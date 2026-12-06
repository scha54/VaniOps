import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
  ShieldAlert,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  AgentTraceStep,
  ErpTransaction,
  NoiseProfileId,
  SessionMetrics,
  TranscriptEntry,
} from '../types/vaniops';
import {
  AVATAR_FIELD_OPERATOR,
  AVATAR_OPS_MANAGER,
  FIELD_SCENARIOS,
  NOISE_PROFILES,
} from '../data/scenarios';

interface LiveConsoleViewProps {
  isLiveConnected: boolean;
  isConnecting: boolean;
  isMuted: boolean;
  isAgentSpeaking: boolean;
  liveError: string | null;
  currentDbSpl: number;
  waveformBars: number[];
  noiseProfile: NoiseProfileId;
  mixNoiseIntoMic: boolean;
  onChangeNoiseProfile: (profile: NoiseProfileId) => void;
  onToggleMixNoise: () => void;
  onStartLive: () => void;
  onStopLive: () => void;
  onToggleMute: () => void;
  onInterruptAgent: () => void;
  onSendUtterance: (text: string, languageHint?: string) => Promise<void>;
  isSendingText: boolean;
  transcripts: TranscriptEntry[];
  trace: AgentTraceStep[];
  transactions: ErpTransaction[];
  metrics: SessionMetrics;
  onCommitStaged: (txnId: string) => Promise<void>;
  onResolveHitl: (txnId: string, decision: 'APPROVE' | 'REJECT', note?: string) => Promise<void>;
  onUndoTransaction: (txnId: string) => Promise<void>;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return '';
  }
}

export const LiveConsoleView: React.FC<LiveConsoleViewProps> = ({
  isLiveConnected,
  isConnecting,
  isMuted,
  isAgentSpeaking,
  liveError,
  currentDbSpl,
  waveformBars,
  noiseProfile,
  mixNoiseIntoMic,
  onChangeNoiseProfile,
  onToggleMixNoise,
  onStartLive,
  onStopLive,
  onToggleMute,
  onInterruptAgent,
  onSendUtterance,
  isSendingText,
  transcripts,
  trace,
  transactions,
  metrics,
  onCommitStaged,
  onResolveHitl,
  onUndoTransaction,
}) => {
  const [inputText, setInputText] = useState('');
  const [hitlNotes, setHitlNotes] = useState<Record<string, string>>({});
  const [busyTxnId, setBusyTxnId] = useState<string | null>(null);
  const [managerAvatarErr, setManagerAvatarErr] = useState(false);
  const [operatorAvatarErr, setOperatorAvatarErr] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  const activeNoiseObj =
    NOISE_PROFILES.find((n) => n.id === noiseProfile) ?? NOISE_PROFILES[0];

  const pendingHitlTxns = transactions.filter((t) => t.status === 'PENDING_HITL');
  const stagedReadbackTxns = transactions.filter((t) => t.status === 'STAGED_READBACK');
  const latestCommittedTxn = transactions.find((t) => t.status === 'COMMITTED');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputText.trim();
    if (!cleaned || isSendingText) return;
    setInputText('');
    await onSendUtterance(cleaned);
  };

  const handleScenarioClick = async (utterance: string, language: string, recNoise: NoiseProfileId) => {
    if (isSendingText) return;
    onChangeNoiseProfile(recNoise);
    await onSendUtterance(utterance, language);
  };

  const handleHitlAction = async (txnId: string, decision: 'APPROVE' | 'REJECT') => {
    setBusyTxnId(txnId);
    try {
      await onResolveHitl(txnId, decision, hitlNotes[txnId] ?? '');
    } finally {
      setBusyTxnId(null);
    }
  };

  const handleCommitAction = async (txnId: string) => {
    setBusyTxnId(txnId);
    try {
      await onCommitStaged(txnId);
    } finally {
      setBusyTxnId(null);
    }
  };

  const handleUndoAction = async (txnId: string) => {
    setBusyTxnId(txnId);
    try {
      await onUndoTransaction(txnId);
    } finally {
      setBusyTxnId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Measured Performance & Acoustic Bar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Voice Control & Waveform Panel */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-lg font-semibold text-slate-900 tracking-tight">
                Live Voice Operations Channel
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Gemini Live native audio-to-audio · Hinglish, Tanglish, Marathi, Gujarati, Bengali & English
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isLiveConnected ? (
                <>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      isMuted
                        ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    {isMuted ? 'Unmute Mic' : 'Mute Mic'}
                  </button>
                  {isAgentSpeaking && (
                    <button
                      type="button"
                      onClick={onInterruptAgent}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Interrupt
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onStopLive}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <PhoneOff className="w-3.5 h-3.5" />
                    End Voice
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onStartLive}
                  disabled={isConnecting}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <Mic className="w-3.5 h-3.5" />
                  {isConnecting ? 'Connecting Live Audio…' : 'Start Live Voice'}
                </button>
              )}
            </div>
          </div>

          {liveError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{liveError}</span>
            </div>
          )}

          {/* Real-time Audio Waveform Visualizer */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {operatorAvatarErr ? (
                <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-semibold shrink-0">
                  VS
                </div>
              ) : (
                <img
                  src={AVATAR_FIELD_OPERATOR}
                  alt="Field supervisor Vikram Singh"
                  referrerPolicy="no-referrer"
                  onError={() => setOperatorAvatarErr(true)}
                  className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                />
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  Vikram Singh · Warehouse Floor Lead
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <span>
                    {isLiveConnected
                      ? isAgentSpeaking
                        ? 'Agent speaking (speak anytime to interrupt)'
                        : isMuted
                        ? 'Microphone muted'
                        : 'Listening at 16 kHz PCM'
                      : 'Voice standby — click Start Live Voice or trigger a scenario below'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 h-9 shrink-0" aria-label="Live audio level">
              {waveformBars.map((level, idx) => (
                <div
                  key={idx}
                  className={`w-1 rounded-sm transition-transform duration-100 ${
                    isAgentSpeaking
                      ? 'bg-[#0F766E]'
                      : isLiveConnected && !isMuted
                      ? 'bg-slate-700'
                      : 'bg-slate-300'
                  }`}
                  style={{
                    height: '28px',
                    transform: `scaleY(${Math.max(0.14, Math.min(1, level))})`,
                  }}
                />
              ))}
            </div>
          </div>

          {/* Real Measured Latency & Throughput Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-slate-100">
            <div>
              <div className="text-[11px] text-slate-500">Response Latency</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {metrics.avgResponseLatencyMs > 0 ? `${metrics.avgResponseLatencyMs} ms` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">ERP Tool Latency</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {metrics.avgToolLatencyMs > 0 ? `${metrics.avgToolLatencyMs} ms` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Committed Vouchers</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {metrics.completedTransactions}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Exceptions Caught</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-amber-700 mt-0.5">
                {metrics.exceptionsPrevented}
              </div>
            </div>
          </div>
        </div>

        {/* Acoustic Field Resilience Controller */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Acoustic Field Resilience
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Simulate real loading-bay or mandi noise in the live mic stream
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                {isLiveConnected ? currentDbSpl : activeNoiseObj.baselineDb} dB SPL
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                {activeNoiseObj.snrLabel}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
            {NOISE_PROFILES.map((profile) => {
              const active = profile.id === noiseProfile;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => onChangeNoiseProfile(profile.id)}
                  className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors text-left truncate ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {profile.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100">
            <span className="text-xs text-slate-600 leading-snug">
              {activeNoiseObj.description}
            </span>
            <button
              type="button"
              onClick={onToggleMixNoise}
              disabled={noiseProfile === 'quiet'}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
                mixNoiseIntoMic && noiseProfile !== 'quiet'
                  ? 'bg-[#0F766E] border-[#0F766E] text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {mixNoiseIntoMic && noiseProfile !== 'quiet' ? 'Noise Active' : 'Inject Noise'}
            </button>
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace: Transcript + Scenarios (Left) | HITL + Agent Trace (Right) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: Live Dialogue & Quick Regional Scenarios */}
        <div className="lg:col-span-7 space-y-6">
          {/* Guided Code-Switched Field Scenarios */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Field Voice Scenarios
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Run a regional code-switched workflow directly through the live Gemini agent
                </p>
              </div>
              <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                {isLiveConnected ? 'Routes to Live Audio' : 'Routes to ADK Agent'}
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {FIELD_SCENARIOS.map((sc) => (
                <div key={sc.id} className="py-3 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900">{sc.title}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-[#0F766E] font-medium">{sc.language}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      “{sc.utterance}”
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {sc.capabilityDemonstrated}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isSendingText}
                      onClick={() => handleScenarioClick(sc.utterance, sc.language, sc.recommendedNoise)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      Run Turn
                    </button>
                    {sc.followUpUtterance && stagedReadbackTxns.length > 0 && (
                      <button
                        type="button"
                        disabled={isSendingText}
                        onClick={() =>
                          handleScenarioClick(
                            sc.followUpUtterance!,
                            sc.language,
                            sc.recommendedNoise
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      >
                        {sc.followUpLabel ?? 'Confirm'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Transcript & Utterance Input */}
          <div className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Live Dialogue & Bilingual Transcript
                </h2>
                <p className="text-xs text-slate-500">
                  Real-time speech transcription, mid-sentence corrections, and spoken read-backs
                </p>
              </div>
              {isAgentSpeaking && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] whitespace-nowrap shrink-0">
                  <Volume2 className="w-3.5 h-3.5" />
                  Speaking
                </span>
              )}
            </div>

            <div className="p-5 space-y-4 max-h-[380px] overflow-y-auto bg-slate-50/40">
              {transcripts.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No voice turns recorded yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    Click Start Live Voice to speak in Hinglish, Tanglish, or English—or trigger any field scenario above to watch multi-step ERP orchestration in action.
                  </p>
                </div>
              ) : (
                transcripts.map((entry) => {
                  const isOperator = entry.speaker === 'operator';
                  const isSupervisor = entry.speaker === 'supervisor';
                  return (
                    <div key={entry.id} className="space-y-1">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span
                          className={`font-semibold ${
                            isOperator
                              ? 'text-slate-900'
                              : isSupervisor
                              ? 'text-amber-700'
                              : entry.speaker === 'agent'
                              ? 'text-[#0F766E]'
                              : 'text-slate-500'
                          }`}
                        >
                          {isOperator
                            ? 'Vikram (Field Operator)'
                            : isSupervisor
                            ? 'Priya Sharma (Ops Manager)'
                            : entry.speaker === 'agent'
                            ? 'VaniOps Copilot'
                            : 'System'}
                        </span>
                        {entry.languageTag && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{entry.languageTag}</span>
                          </>
                        )}
                        {entry.interrupted && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 font-medium">Interrupted by speaker</span>
                          </>
                        )}
                        {typeof entry.latencyMs === 'number' && entry.latencyMs > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{entry.latencyMs} ms</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatTime(entry.timestamp)}</span>
                      </div>
                      <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {entry.text}
                      </p>
                    </div>
                  );
                })
              )}
              <div ref={transcriptEndRef} />
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type a Hinglish, Tanglish, or English instruction (or speak live)..."
                className="flex-1 text-sm bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E]"
              />
              <button
                type="submit"
                disabled={isSendingText || !inputText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                {isSendingText ? 'Running…' : 'Send Turn'}
              </button>
            </form>
          </div>
        </div>

        {/* Right 5 Columns: HITL Approval & Read-Back Gate + Agent Action Trace */}
        <div className="lg:col-span-5 space-y-6">
          {/* Human-in-the-Loop & Transaction Safety Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {managerAvatarErr ? (
                  <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-semibold shrink-0">
                    PS
                  </div>
                ) : (
                  <img
                    src={AVATAR_OPS_MANAGER}
                    alt="Operations Manager Priya Sharma"
                    referrerPolicy="no-referrer"
                    onError={() => setManagerAvatarErr(true)}
                    className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900 truncate">
                    Verification & Approval Gate
                  </h2>
                  <p className="text-xs text-slate-500 truncate">
                    Priya Sharma · Operations Manager (HITL)
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap shrink-0">
                {pendingHitlTxns.length + stagedReadbackTxns.length} pending
              </span>
            </div>

            {pendingHitlTxns.length === 0 && stagedReadbackTxns.length === 0 ? (
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <p className="text-xs text-slate-500 leading-relaxed">
                  No exceptions or read-backs awaiting action. Out-of-policy orders (credit limit breach, duplicates, low stock, or orders over ₹75,000) pause here automatically.
                </p>
                {latestCommittedTxn && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-800 truncate">
                        Latest Commit: {latestCommittedTxn.voucherNo} · {latestCommittedTxn.partyName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        ₹{latestCommittedTxn.totalInr.toLocaleString('en-IN')} · {latestCommittedTxn.languageDetected}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyTxnId === latestCommittedTxn.id}
                      onClick={() => handleUndoAction(latestCommittedTxn.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Undo
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border-t border-slate-200">
                {/* HITL Escalations */}
                {pendingHitlTxns.map((txn) => (
                  <div key={txn.id} className="pt-4 pb-3 first:pt-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                          <span>Manager Approval Required · {txn.voucherNo}</span>
                        </div>
                        <div className="text-xs text-slate-700 mt-1">
                          {txn.partyName} · {txn.items.map((i) => `${i.quantity} ${i.unit} ${i.itemName}`).join(', ')}
                        </div>
                      </div>
                      <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 shrink-0">
                        ₹{txn.totalInr.toLocaleString('en-IN')}
                      </div>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 space-y-1">
                      {txn.policyFlags.map((flag, i) => (
                        <div key={i} className="text-xs text-amber-900">
                          <span className="font-semibold">{flag.code.replace(/_/g, ' ')}:</span>{' '}
                          {flag.message}
                        </div>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={hitlNotes[txn.id] ?? ''}
                      onChange={(e) =>
                        setHitlNotes((prev) => ({ ...prev, [txn.id]: e.target.value }))
                      }
                      placeholder="Optional approval/rejection note for audit log..."
                      className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E]"
                    />

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyTxnId === txn.id}
                        onClick={() => handleHitlAction(txn.id, 'APPROVE')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve & Commit
                      </button>
                      <button
                        type="button"
                        disabled={busyTxnId === txn.id}
                        onClick={() => handleHitlAction(txn.id, 'REJECT')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50 disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject Entry
                      </button>
                    </div>
                  </div>
                ))}

                {/* Spoken Read-Back Staged Transactions */}
                {stagedReadbackTxns.map((txn) => (
                  <div key={txn.id} className="pt-4 pb-2 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#0F766E]">
                          Awaiting Spoken Read-Back · {txn.voucherNo}
                        </div>
                        <div className="text-xs text-slate-700 mt-0.5">
                          {txn.partyName} · {txn.items.map((i) => `${i.quantity} ${i.unit} ${i.itemName}`).join(', ')}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Payment: {txn.paymentMode.replace('_', ' ')} · GST ₹{txn.gstInr.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 shrink-0">
                        ₹{txn.totalInr.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyTxnId === txn.id}
                        onClick={() => handleCommitAction(txn.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Confirm & Post to ERP
                      </button>
                      <button
                        type="button"
                        disabled={busyTxnId === txn.id}
                        onClick={() => handleUndoAction(txn.id)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Agent Workflow Action Trace */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Agent Action Trace
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Multi-step ADK tool invocations, policy checks, and ERP mutations
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                {trace.length} events
              </span>
            </div>

            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto pr-1">
              {trace.map((step) => {
                const statusColor =
                  step.status === 'blocked'
                    ? 'text-red-700'
                    : step.status === 'warning'
                    ? 'text-amber-700'
                    : step.status === 'pending'
                    ? 'text-[#0F766E]'
                    : 'text-emerald-700';

                const statusLabel =
                  step.status === 'blocked'
                    ? 'Escalated'
                    : step.status === 'warning'
                    ? 'Flagged'
                    : step.status === 'pending'
                    ? 'Staged'
                    : 'Verified';

                return (
                  <div key={step.id} className="py-3 first:pt-1 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 text-slate-500 min-w-0 truncate">
                        <span className={`font-semibold ${statusColor}`}>{statusLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-600 truncate">
                          {step.toolName ?? step.stage}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums text-slate-400 shrink-0">
                        <span>{step.latencyMs} ms</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTime(step.timestamp)}</span>
                      </div>
                    </div>
                    <div className="text-xs font-medium text-slate-900">{step.title}</div>
                    <div className="text-xs text-slate-500 leading-snug">{step.detail}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
