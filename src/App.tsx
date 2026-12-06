import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Database,
  Menu,
  Mic,
  PhoneOff,
  Radio,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import {
  ErpSnapshot,
  NoiseProfileId,
  TranscriptEntry,
} from './types/vaniops';
import {
  LiveAudioPlayer,
  computeAudioMetrics,
  float32ToPcm16Base64,
  generateAmbientNoiseFrame,
} from './utils/audioEngine';
import {
  AVATAR_FIELD_OPERATOR,
  NOISE_PROFILES,
} from './data/scenarios';
import { LiveConsoleView } from './components/LiveConsoleView';
import { ErpLedgerView } from './components/ErpLedgerView';
import { RoiEconomicsView } from './components/RoiEconomicsView';
import { ChannelOutputsView } from './components/ChannelOutputsView';

type TabId = 'live' | 'erp' | 'roi' | 'channels';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'live', label: 'Live Console', icon: Radio },
  { id: 'erp', label: 'ERP & Ledger', icon: Database },
  { id: 'roi', label: 'ROI & Economics', icon: BarChart3 },
  { id: 'channels', label: 'Channel Outputs', icon: Share2 },
];

const EMPTY_WAVEFORM = new Array(16).fill(0.14);

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('live');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [snapshot, setSnapshot] = useState<ErpSnapshot | null>(null);
  const [isLoadingErp, setIsLoadingErp] = useState(true);
  const [erpError, setErpError] = useState<string | null>(null);

  // Voice & Live API State
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [noiseProfile, setNoiseProfile] = useState<NoiseProfileId>('warehouse_forklift');
  const [mixNoiseIntoMic, setMixNoiseIntoMic] = useState(false);
  const [currentDbSpl, setCurrentDbSpl] = useState(74);
  const [waveformBars, setWaveformBars] = useState<number[]>(EMPTY_WAVEFORM);
  const [isSendingText, setIsSendingText] = useState(false);
  const [sidebarAvatarErr, setSidebarAvatarErr] = useState(false);

  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([
    {
      id: 'init-1',
      speaker: 'system',
      text: 'VaniOps is connected to Jaipur, Coimbatore, Surat, Pune, and Kolkata ERP master tables. Start Live Voice to speak naturally—or run any regional field scenario.',
      timestamp: new Date().toISOString(),
    },
  ]);

  // Refs to prevent stale closures in Web Audio & WebSocket callbacks
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playerRef = useRef<LiveAudioPlayer | null>(null);
  const isMutedRef = useRef(false);
  const noiseProfileRef = useRef<NoiseProfileId>('warehouse_forklift');
  const mixNoiseRef = useRef(false);
  const noisePhaseRef = useRef(0);
  const sessionIdRef = useRef(`sess-${Date.now()}`);
  const activeAgentTranscriptIdRef = useRef<string | null>(null);
  const activeOperatorTranscriptIdRef = useRef<string | null>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    noiseProfileRef.current = noiseProfile;
    const prof = NOISE_PROFILES.find((p) => p.id === noiseProfile);
    if (prof && !isLiveConnected) {
      setCurrentDbSpl(prof.baselineDb);
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && prof) {
      wsRef.current.send(
        JSON.stringify({
          type: 'noise_profile',
          noiseProfile: `${prof.label} (${prof.baselineDb} dB)`,
        })
      );
    }
  }, [noiseProfile, isLiveConnected]);

  useEffect(() => {
    mixNoiseRef.current = mixNoiseIntoMic;
  }, [mixNoiseIntoMic]);

  const fetchErpState = useCallback(async () => {
    try {
      const res = await fetch('/api/erp/state');
      if (!res.ok) throw new Error('Failed to load ERP state.');
      const data = (await res.json()) as ErpSnapshot;
      setSnapshot(data);
      setErpError(null);
    } catch (err) {
      setErpError(err instanceof Error ? err.message : 'Unable to reach ERP backend.');
    } finally {
      setIsLoadingErp(false);
    }
  }, []);

  useEffect(() => {
    void fetchErpState();
  }, [fetchErpState]);

  const appendTranscript = useCallback((entry: Omit<TranscriptEntry, 'id' | 'timestamp'>) => {
    const id = `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setTranscripts((prev) => [
      ...prev,
      { ...entry, id, timestamp: new Date().toISOString() },
    ]);
    return id;
  }, []);

  const stopLiveSession = useCallback(() => {
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      void inputAudioCtxRef.current.close();
      inputAudioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    if (playerRef.current) {
      playerRef.current.close();
      playerRef.current = null;
    }
    activeAgentTranscriptIdRef.current = null;
    activeOperatorTranscriptIdRef.current = null;
    setIsLiveConnected(false);
    setIsConnecting(false);
    setIsAgentSpeaking(false);
    setWaveformBars(EMPTY_WAVEFORM);
  }, []);

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, [stopLiveSession]);

  const startLiveSession = useCallback(async () => {
    if (isLiveConnected || isConnecting) return;
    setLiveError(null);
    setIsConnecting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: false, // keep realistic field audio controllable
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
      wsRef.current = ws;

      const player = new LiveAudioPlayer((speaking) => {
        setIsAgentSpeaking(speaking);
        if (speaking) {
          setWaveformBars(
            Array.from({ length: 16 }, () => 0.25 + Math.random() * 0.72)
          );
        }
      });
      playerRef.current = player;

      ws.onopen = () => {
        const prof = NOISE_PROFILES.find((p) => p.id === noiseProfileRef.current);
        if (prof) {
          ws.send(
            JSON.stringify({
              type: 'noise_profile',
              noiseProfile: `${prof.label} (${prof.baselineDb} dB)`,
            })
          );
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type: string;
            data?: string;
            text?: string;
            ms?: number;
            error?: string;
            snapshot?: ErpSnapshot;
          };

          if (msg.type === 'session_ready') {
            setIsLiveConnected(true);
            setIsConnecting(false);
            if (msg.snapshot) setSnapshot(msg.snapshot);

            // Start 16kHz PCM microphone streaming once Gemini Live session is ready
            const inputCtx = new AudioContext({ sampleRate: 16000 });
            inputAudioCtxRef.current = inputCtx;
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
              if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
              if (isMutedRef.current) {
                setWaveformBars(EMPTY_WAVEFORM);
                return;
              }
              const raw = e.inputBuffer.getChannelData(0);
              const mixed = new Float32Array(raw.length);
              if (mixNoiseRef.current && noiseProfileRef.current !== 'quiet') {
                const noise = generateAmbientNoiseFrame(
                  raw.length,
                  noiseProfileRef.current,
                  noisePhaseRef.current
                );
                noisePhaseRef.current += raw.length;
                for (let i = 0; i < raw.length; i++) {
                  mixed[i] = Math.max(-1, Math.min(1, raw[i] + noise[i]));
                }
              } else {
                mixed.set(raw);
              }

              const { rms, dbSpl } = computeAudioMetrics(mixed);
              setCurrentDbSpl(dbSpl);
              setWaveformBars((prev) => [
                ...prev.slice(1),
                Math.max(0.14, Math.min(1, rms * 5.2)),
              ]);

              const base64 = float32ToPcm16Base64(mixed);
              wsRef.current.send(JSON.stringify({ type: 'audio', audio: base64 }));
            };

            source.connect(processor);
            processor.connect(inputCtx.destination);
            appendTranscript({
              speaker: 'system',
              text: 'Live Voice connected via Gemini Live API (16 kHz in / 24 kHz out). Speak naturally in Hinglish, Tanglish, or English—interrupt anytime.',
            });
            return;
          }

          if (msg.type === 'audio' && msg.data) {
            playerRef.current?.enqueuePcmBase64(msg.data);
            return;
          }

          if (msg.type === 'interrupted') {
            playerRef.current?.interrupt();
            if (activeAgentTranscriptIdRef.current) {
              const targetId = activeAgentTranscriptIdRef.current;
              setTranscripts((prev) =>
                prev.map((t) => (t.id === targetId ? { ...t, interrupted: true } : t))
              );
              activeAgentTranscriptIdRef.current = null;
            }
            return;
          }

          if (msg.type === 'input_transcript' && msg.text) {
            activeAgentTranscriptIdRef.current = null;
            if (!activeOperatorTranscriptIdRef.current) {
              activeOperatorTranscriptIdRef.current = appendTranscript({
                speaker: 'operator',
                text: msg.text,
              });
            } else {
              const opId = activeOperatorTranscriptIdRef.current;
              setTranscripts((prev) =>
                prev.map((t) => (t.id === opId ? { ...t, text: `${t.text}${msg.text}` } : t))
              );
            }
            return;
          }

          if (msg.type === 'output_transcript' && msg.text) {
            activeOperatorTranscriptIdRef.current = null;
            if (!activeAgentTranscriptIdRef.current) {
              activeAgentTranscriptIdRef.current = appendTranscript({
                speaker: 'agent',
                text: msg.text,
              });
            } else {
              const agId = activeAgentTranscriptIdRef.current;
              setTranscripts((prev) =>
                prev.map((t) => (t.id === agId ? { ...t, text: `${t.text}${msg.text}` } : t))
              );
            }
            return;
          }

          if (msg.type === 'latency' && typeof msg.ms === 'number') {
            if (activeAgentTranscriptIdRef.current) {
              const agId = activeAgentTranscriptIdRef.current;
              setTranscripts((prev) =>
                prev.map((t) => (t.id === agId ? { ...t, latencyMs: msg.ms } : t))
              );
            }
            return;
          }

          if (msg.type === 'turn_complete') {
            activeAgentTranscriptIdRef.current = null;
            activeOperatorTranscriptIdRef.current = null;
            return;
          }

          if (msg.type === 'erp_snapshot' && msg.snapshot) {
            setSnapshot(msg.snapshot);
            return;
          }

          if (msg.type === 'error' && msg.error) {
            setLiveError(msg.error);
            stopLiveSession();
          }
        } catch {
          // ignore parse error
        }
      };

      ws.onerror = () => {
        setLiveError('Live voice WebSocket connection failed. Please try again.');
        stopLiveSession();
      };

      ws.onclose = () => {
        stopLiveSession();
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone access is required for live voice mode.';
      setLiveError(msg);
      stopLiveSession();
    }
  }, [appendTranscript, isConnecting, isLiveConnected, stopLiveSession]);

  const handleInterruptAgent = useCallback(() => {
    playerRef.current?.interrupt();
    if (activeAgentTranscriptIdRef.current) {
      const id = activeAgentTranscriptIdRef.current;
      setTranscripts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, interrupted: true } : t))
      );
      activeAgentTranscriptIdRef.current = null;
    }
  }, []);

  const handleSendUtterance = useCallback(
    async (text: string, languageHint?: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;

      const prof = NOISE_PROFILES.find((p) => p.id === noiseProfileRef.current);
      const noiseLabel = prof ? `${prof.label} (${prof.baselineDb} dB)` : 'Quiet Depot';

      // If Gemini Live voice WebSocket is open, inject directly so Gemini replies by native audio!
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        playerRef.current?.interrupt();
        activeAgentTranscriptIdRef.current = null;
        activeOperatorTranscriptIdRef.current = null;
        appendTranscript({
          speaker: 'operator',
          text: cleaned,
          languageTag: languageHint,
        });
        wsRef.current.send(JSON.stringify({ type: 'text', text: cleaned }));
        return;
      }

      // Otherwise execute through our multi-step ADK Gemini backend route
      setIsSendingText(true);
      setLiveError(null);
      appendTranscript({
        speaker: 'operator',
        text: cleaned,
        languageTag: languageHint,
      });

      try {
        const res = await fetch('/api/agent/turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            utterance: cleaned,
            sessionId: sessionIdRef.current,
            noiseProfile: noiseLabel,
            languageHint,
          }),
        });
        const data = (await res.json()) as {
          reply?: string;
          latencyMs?: number;
          snapshot?: ErpSnapshot;
          error?: string;
        };
        if (!res.ok || data.error) {
          throw new Error(data.error || 'Agent turn failed.');
        }
        if (data.snapshot) setSnapshot(data.snapshot);
        appendTranscript({
          speaker: 'agent',
          text: data.reply || 'Workflow step completed.',
          latencyMs: data.latencyMs,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to process instruction.';
        setLiveError(msg);
      } finally {
        setIsSendingText(false);
      }
    },
    [appendTranscript]
  );

  const handleCommitStaged = useCallback(
    async (txnId: string) => {
      const res = await fetch(`/api/erp/transactions/${encodeURIComponent(txnId)}/commit`, {
        method: 'POST',
      });
      const data = (await res.json()) as { snapshot?: ErpSnapshot; error?: string };
      if (!res.ok || data.error) {
        setLiveError(data.error || 'Failed to commit transaction.');
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      appendTranscript({
        speaker: 'system',
        text: `Transaction ${txnId} confirmed and posted to ERP inventory & ledger.`,
      });
    },
    [appendTranscript]
  );

  const handleResolveHitl = useCallback(
    async (txnId: string, decision: 'APPROVE' | 'REJECT', note?: string) => {
      const res = await fetch(`/api/erp/approvals/${encodeURIComponent(txnId)}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          note: note ?? '',
          supervisor: 'Priya Sharma (Ops Manager)',
        }),
      });
      const data = (await res.json()) as { snapshot?: ErpSnapshot; error?: string };
      if (!res.ok || data.error) {
        setLiveError(data.error || 'Failed to resolve approval.');
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      appendTranscript({
        speaker: 'supervisor',
        text: `${decision === 'APPROVE' ? 'Approved' : 'Rejected'} ${txnId}${note ? ` — "${note}"` : ''}.`,
      });
    },
    [appendTranscript]
  );

  const handleUndoTransaction = useCallback(
    async (txnId: string) => {
      const res = await fetch(`/api/erp/transactions/${encodeURIComponent(txnId)}/undo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Operator one-click undo' }),
      });
      const data = (await res.json()) as { snapshot?: ErpSnapshot; error?: string };
      if (!res.ok || data.error) {
        setLiveError(data.error || 'Unable to undo transaction.');
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      appendTranscript({
        speaker: 'system',
        text: `Reversed transaction ${txnId}. Inventory quantities and party khata restored.`,
      });
    },
    [appendTranscript]
  );

  const handleResetDemo = useCallback(async () => {
    const res = await fetch('/api/erp/reset', { method: 'POST' });
    if (res.ok) {
      const data = (await res.json()) as ErpSnapshot;
      setSnapshot(data);
      sessionIdRef.current = `sess-${Date.now()}`;
      setTranscripts([
        {
          id: `reset-${Date.now()}`,
          speaker: 'system',
          text: 'ERP ledger, warehouse stock, and workflow trace reset to initial shift baseline.',
          timestamp: new Date().toISOString(),
        },
      ]);
      setLiveError(null);
    }
  }, []);

  const pendingHitlCount =
    snapshot?.transactions.filter((t) => t.status === 'PENDING_HITL').length ?? 0;

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Live Console';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Sidebar Navigation (248px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] shrink-0 bg-white border-r border-slate-200 justify-between">
        <div>
          <div className="h-14 px-5 flex items-center border-b border-slate-200">
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display">
              VaniOps
            </span>
          </div>

          <nav className="p-3 space-y-1" aria-label="Workspace navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0F766E]/10 text-[#0F766E]'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'live' && pendingHitlCount > 0 && (
                    <span className="text-xs font-mono font-semibold text-amber-700 tabular-nums">
                      {pendingHitlCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Operator Identity & Reset Control */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {sidebarAvatarErr ? (
              <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-semibold shrink-0">
                VS
              </div>
            ) : (
              <img
                src={AVATAR_FIELD_OPERATOR}
                alt="Vikram Singh"
                referrerPolicy="no-referrer"
                onError={() => setSidebarAvatarErr(true)}
                className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">Vikram Singh</div>
              <div className="text-[11px] text-slate-500 truncate">Om Logistics · Shift A</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Shift Data
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-64 bg-white border-r border-slate-200 flex flex-col justify-between p-4 z-50">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <span className="text-base font-bold text-slate-900 font-display">VaniOps</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                  className="p-1.5 text-slate-600 hover:text-slate-900"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="mt-3 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg ${
                        active
                          ? 'bg-[#0F766E]/10 text-[#0F766E]'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={() => {
                void handleResetDemo();
                setMobileMenuOpen(false);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Shift Data
            </button>
          </div>
          <div
            className="flex-1 bg-slate-900/30"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean SaaS Top Bar: Contextual Breadcrumb on Left, Single Primary Action on Right */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 whitespace-nowrap">VaniOps</span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="shrink-0">
            {isLiveConnected ? (
              <button
                type="button"
                onClick={stopLiveSession}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                End Live Session
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('live');
                  void startLiveSession();
                }}
                disabled={isConnecting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Mic className="w-3.5 h-3.5" />
                {isConnecting ? 'Connecting…' : 'Start Live Voice'}
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1360px] w-full mx-auto">
          {isLoadingErp ? (
            <div className="space-y-4">
              <div className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
                <div className="lg:col-span-5 h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
              </div>
            </div>
          ) : erpError || !snapshot ? (
            <div className="bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-red-700">
                {erpError || 'Could not load ERP workspace data.'}
              </p>
              <button
                type="button"
                onClick={() => void fetchErpState()}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'live' && (
                <LiveConsoleView
                  isLiveConnected={isLiveConnected}
                  isConnecting={isConnecting}
                  isMuted={isMuted}
                  isAgentSpeaking={isAgentSpeaking}
                  liveError={liveError}
                  currentDbSpl={currentDbSpl}
                  waveformBars={waveformBars}
                  noiseProfile={noiseProfile}
                  mixNoiseIntoMic={mixNoiseIntoMic}
                  onChangeNoiseProfile={setNoiseProfile}
                  onToggleMixNoise={() => setMixNoiseIntoMic((prev) => !prev)}
                  onStartLive={() => void startLiveSession()}
                  onStopLive={stopLiveSession}
                  onToggleMute={() => setIsMuted((prev) => !prev)}
                  onInterruptAgent={handleInterruptAgent}
                  onSendUtterance={handleSendUtterance}
                  isSendingText={isSendingText}
                  transcripts={transcripts}
                  trace={snapshot.trace}
                  transactions={snapshot.transactions}
                  metrics={snapshot.metrics}
                  onCommitStaged={handleCommitStaged}
                  onResolveHitl={handleResolveHitl}
                  onUndoTransaction={handleUndoTransaction}
                />
              )}
              {activeTab === 'erp' && (
                <ErpLedgerView
                  inventory={snapshot.inventory}
                  parties={snapshot.parties}
                  transactions={snapshot.transactions}
                  onCommitStaged={handleCommitStaged}
                  onUndoTransaction={handleUndoTransaction}
                  onResolveHitl={handleResolveHitl}
                />
              )}
              {activeTab === 'roi' && (
                <RoiEconomicsView
                  metrics={snapshot.metrics}
                  transactions={snapshot.transactions}
                />
              )}
              {activeTab === 'channels' && (
                <ChannelOutputsView transactions={snapshot.transactions} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
