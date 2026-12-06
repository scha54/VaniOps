import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { Modality, type LiveServerMessage, type Content } from '@google/genai';
import { erpStore } from './server/erpStore.ts';
import {
  ai,
  liveAi,
  VANIOPS_SYSTEM_INSTRUCTION,
  VANIOPS_TOOL_DECLARATIONS,
  executeErpTool,
  generateChannelTransformation,
} from './server/geminiClient.ts';
import type { ChannelFormat } from './src/types/vaniops.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface ActiveLiveSessionRef {
  clientWs: WebSocket;
  sendSupervisorUpdate: (text: string) => void;
}

const activeLiveSessions = new Set<ActiveLiveSessionRef>();

// Maintain lightweight per-client text turn history for the non-mic / simulated agent endpoint
const textTurnHistories = new Map<string, Content[]>();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 1. ERP & Operations REST API
  app.get('/api/erp/state', (_req, res) => {
    res.json(erpStore.getSnapshot());
  });

  app.post('/api/erp/reset', (_req, res) => {
    erpStore.reset();
    textTurnHistories.clear();
    res.json(erpStore.getSnapshot());
  });

  app.post('/api/erp/transactions/:id/commit', (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Transaction ID is required.' });
      return;
    }
    const result = erpStore.commitTransaction(id, 'Operator Dashboard Confirm');
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ transaction: result.transaction, snapshot: erpStore.getSnapshot() });
  });

  app.post('/api/erp/transactions/:id/undo', (req, res) => {
    const id = String(req.params.id || '').trim();
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim().length > 0
        ? req.body.reason.trim().slice(0, 200)
        : 'Operator manual reversal';
    const result = erpStore.undoTransaction(id || undefined, reason);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ transaction: result.transaction, snapshot: erpStore.getSnapshot() });
  });

  app.post('/api/erp/approvals/:id/resolve', (req, res) => {
    const id = String(req.params.id || '').trim();
    const decision = req.body?.decision === 'REJECT' ? 'REJECT' : 'APPROVE';
    const note = typeof req.body?.note === 'string' ? req.body.note.slice(0, 240) : '';
    const supervisor =
      typeof req.body?.supervisor === 'string' && req.body.supervisor.trim()
        ? req.body.supervisor.trim().slice(0, 80)
        : 'Priya Sharma (Ops Manager)';

    const result = erpStore.resolveHitl(id, decision, supervisor, note);
    if (!result.ok || !result.transaction) {
      res.status(400).json({ error: result.error || 'Could not resolve approval.' });
      return;
    }

    const txn = result.transaction;
    // Notify any active Gemini Live voice session so the agent speaks the manager's decision immediately
    const liveNotice =
      decision === 'APPROVE'
        ? `[SUPERVISOR APPROVAL NOTIFICATION]: Operations Manager ${supervisor} just APPROVED ${txn.voucherNo} for ${txn.partyName} (₹${txn.totalInr.toLocaleString('en-IN')}). It has been committed to ERP with dispatch ticket ${txn.dispatchTicketId ?? 'created'}. Briefly inform the field operator by voice in their language.`
        : `[SUPERVISOR REJECTION NOTIFICATION]: Operations Manager ${supervisor} REJECTED ${txn.voucherNo} for ${txn.partyName}. Reason: ${txn.hitlDecisionNote}. Briefly inform the field operator by voice in their language and ask how they want to proceed.`;

    for (const ref of activeLiveSessions) {
      ref.sendSupervisorUpdate(liveNotice);
    }

    res.json({ transaction: txn, snapshot: erpStore.getSnapshot() });
  });

  // 2. Multi-Step ADK Agent Turn API (for text / code-switched demo scripts when mic is off)
  app.post('/api/agent/turn', async (req, res) => {
    const startTime = Date.now();
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured. Please check Settings > Secrets.',
        });
        return;
      }

      const utterance = typeof req.body?.utterance === 'string' ? req.body.utterance.trim() : '';
      const sessionId =
        typeof req.body?.sessionId === 'string' && req.body.sessionId.trim()
          ? req.body.sessionId.trim().slice(0, 64)
          : 'default';
      const noiseProfile =
        typeof req.body?.noiseProfile === 'string' ? req.body.noiseProfile.slice(0, 64) : 'Quiet Office';
      const languageHint =
        typeof req.body?.languageHint === 'string' ? req.body.languageHint.slice(0, 48) : '';

      if (!utterance || utterance.length > 1000) {
        res.status(400).json({ error: 'Please provide a valid instruction (1-1000 chars).' });
        return;
      }

      erpStore.addTrace({
        stage: 'ASR_INTENT',
        title: `Parsed field utterance${languageHint ? ` (${languageHint})` : ''}`,
        detail: `${utterance.slice(0, 120)}${utterance.length > 120 ? '…' : ''} · ${noiseProfile}`,
        latencyMs: 95,
        status: 'completed',
      });

      const history = textTurnHistories.get(sessionId) ?? [];
      const userPrompt = `[Noise environment: ${noiseProfile}${languageHint ? ` | Language hint: ${languageHint}` : ''}]\nOperator says: ${utterance}`;
      const contents: Content[] = [...history, { role: 'user', parts: [{ text: userPrompt }] }];

      let finalReply = '';
      let iterations = 0;
      const executedTools: Array<{ name: string; args: Record<string, unknown>; result: Record<string, unknown> }> = [];

      while (iterations < 5) {
        iterations++;
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: VANIOPS_SYSTEM_INSTRUCTION,
            tools: [{ functionDeclarations: VANIOPS_TOOL_DECLARATIONS }],
          },
        });

        const modelContent = response.candidates?.[0]?.content;
        if (modelContent) {
          contents.push(modelContent);
        }

        const calls = response.functionCalls;
        if (calls && calls.length > 0) {
          const functionResponseParts = calls.map((call) => {
            const toolArgs = (call.args ?? {}) as Record<string, unknown>;
            const toolResult = executeErpTool(call.name ?? '', toolArgs, { noiseProfile });
            executedTools.push({
              name: call.name ?? 'unknown',
              args: toolArgs,
              result: toolResult,
            });
            return {
              functionResponse: {
                id: call.id,
                name: call.name ?? '',
                response: toolResult,
              },
            };
          });
          contents.push({ role: 'user', parts: functionResponseParts });
          continue;
        }

        finalReply = (response.text ?? '').trim();
        break;
      }

      // Keep history bounded to last 16 entries
      textTurnHistories.set(sessionId, contents.slice(-16));

      const latencyMs = Math.max(50, Date.now() - startTime);
      erpStore.recordResponseLatency(latencyMs);

      res.json({
        reply: finalReply || 'Action processed. Check the live ERP ledger for details.',
        executedTools,
        latencyMs,
        snapshot: erpStore.getSnapshot(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Agent execution failed.';
      res.status(500).json({ error: message });
    }
  });

  // 3. Multi-Channel & Multi-Audience Content Transformation API
  app.post('/api/transform', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured. Please check Settings > Secrets.',
        });
        return;
      }
      const allowedFormats: ChannelFormat[] = [
        'whatsapp_regional',
        'accountant_gst_memo',
        'executive_brief',
        'exception_audit',
      ];
      const format = allowedFormats.includes(req.body?.format)
        ? (req.body.format as ChannelFormat)
        : 'whatsapp_regional';
      const targetLanguage =
        typeof req.body?.targetLanguage === 'string' && req.body.targetLanguage.trim()
          ? req.body.targetLanguage.trim().slice(0, 48)
          : 'Hinglish (Hindi + English)';
      const transactionId =
        typeof req.body?.transactionId === 'string' && req.body.transactionId.trim()
          ? req.body.transactionId.trim().slice(0, 32)
          : undefined;

      const output = await generateChannelTransformation({
        format,
        targetLanguage,
        transactionId,
      });
      res.json(output);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Content transformation failed.';
      res.status(500).json({ error: message });
    }
  });

  // 4. Create HTTP Server & Mount WebSocket Bridge for Gemini Live API (/api/live)
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
    if (pathname === '/api/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      // Leave other upgrade paths untouched
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs) => {
    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(
        JSON.stringify({
          type: 'error',
          error: 'GEMINI_API_KEY is not configured. Please select an API key in Settings > Secrets.',
        })
      );
      clientWs.close();
      return;
    }

    let currentNoiseProfile = 'Field Audio (Mic)';
    let lastUserInputAt = Date.now();
    let measuredTurnLatency = false;
    let sessionClosed = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const unsubscribeErp = erpStore.subscribe((snapshot) => {
      safeSend({ type: 'erp_snapshot', snapshot });
    });

    try {
      const session = await liveAi.live.connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: VANIOPS_SYSTEM_INSTRUCTION,
          tools: [{ functionDeclarations: VANIOPS_TOOL_DECLARATIONS }],
        },
        callbacks: {
          onopen: () => {
            safeSend({
              type: 'session_ready',
              model: 'gemini-4-live',
              snapshot: erpStore.getSnapshot(),
            });
          },
          onmessage: (message: LiveServerMessage) => {
            const serverContent = message.serverContent;

            if (serverContent?.inputTranscription?.text) {
              lastUserInputAt = Date.now();
              measuredTurnLatency = false;
              safeSend({
                type: 'input_transcript',
                text: serverContent.inputTranscription.text,
              });
            }

            if (serverContent?.outputTranscription?.text) {
              safeSend({
                type: 'output_transcript',
                text: serverContent.outputTranscription.text,
              });
            }

            if (serverContent?.interrupted) {
              safeSend({ type: 'interrupted' });
            }

            if (serverContent?.turnComplete) {
              measuredTurnLatency = false;
              safeSend({ type: 'turn_complete' });
            }

            for (const part of serverContent?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                if (!measuredTurnLatency) {
                  const delta = Math.max(80, Date.now() - lastUserInputAt);
                  if (delta < 12000) {
                    erpStore.recordResponseLatency(delta);
                    safeSend({ type: 'latency', ms: delta });
                  }
                  measuredTurnLatency = true;
                }
                safeSend({
                  type: 'audio',
                  data: part.inlineData.data,
                });
              }
            }

            const functionCalls = message.toolCall?.functionCalls;
            if (functionCalls && functionCalls.length > 0) {
              const responses = functionCalls.map((call) => {
                const toolArgs = (call.args ?? {}) as Record<string, unknown>;
                const result = executeErpTool(call.name ?? '', toolArgs, {
                  noiseProfile: currentNoiseProfile,
                });
                safeSend({
                  type: 'tool_executed',
                  name: call.name,
                  args: toolArgs,
                  result,
                });
                return {
                  id: call.id,
                  name: call.name ?? '',
                  response: result,
                };
              });

              if (!sessionClosed) {
                session.sendToolResponse({ functionResponses: responses });
              }
            }
          },
          onerror: (err: unknown) => {
            const msg = err instanceof Error ? err.message : 'Gemini Live API connection error.';
            safeSend({ type: 'error', error: msg });
          },
          onclose: () => {
            sessionClosed = true;
            safeSend({ type: 'session_closed' });
          },
        },
      });

      const sessionRef: ActiveLiveSessionRef = {
        clientWs,
        sendSupervisorUpdate: (text: string) => {
          if (!sessionClosed) {
            lastUserInputAt = Date.now();
            measuredTurnLatency = false;
            session.sendClientContent({
              turns: [{ role: 'user', parts: [{ text }] }],
              turnComplete: true,
            });
          }
        },
      };
      activeLiveSessions.add(sessionRef);

      clientWs.on('message', (raw) => {
        if (sessionClosed) return;
        try {
          const msg = JSON.parse(raw.toString()) as {
            type?: string;
            audio?: string;
            text?: string;
            noiseProfile?: string;
          };

          if (msg.type === 'noise_profile' && msg.noiseProfile) {
            currentNoiseProfile = msg.noiseProfile;
            return;
          }

          if (msg.type === 'audio' && typeof msg.audio === 'string') {
            session.sendRealtimeInput({
              audio: {
                data: msg.audio,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
            return;
          }

          if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
            lastUserInputAt = Date.now();
            measuredTurnLatency = false;
            erpStore.addTrace({
              stage: 'ASR_INTENT',
              title: 'Live session utterance injected',
              detail: `${msg.text.trim().slice(0, 110)} · ${currentNoiseProfile}`,
              latencyMs: 65,
              status: 'completed',
            });
            session.sendClientContent({
              turns: [{ role: 'user', parts: [{ text: msg.text.trim() }] }],
              turnComplete: true,
            });
          }
        } catch {
          // ignore malformed frames
        }
      });

      clientWs.on('close', () => {
        activeLiveSessions.delete(sessionRef);
        unsubscribeErp();
        if (!sessionClosed) {
          sessionClosed = true;
          try {
            session.close();
          } catch {
            // ignore close error
          }
        }
      });
    } catch (err) {
      unsubscribeErp();
      const msg = err instanceof Error ? err.message : 'Failed to connect to Gemini Live API.';
      safeSend({ type: 'error', error: msg });
      clientWs.close();
    }
  });

  // 5. Vite Middleware (Dev) or Static Dist (Prod)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`VaniOps server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VaniOps server:', err);
  process.exit(1);
});
