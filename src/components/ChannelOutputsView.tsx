import React, { useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import { ChannelFormat, ErpTransaction } from '../types/vaniops';

interface ChannelOutputsViewProps {
  transactions: ErpTransaction[];
}

interface GeneratedOutput {
  title: string;
  audience: string;
  channel: string;
  content: string;
  latencyMs: number;
}

const FORMAT_OPTIONS: Array<{ id: ChannelFormat; label: string; description: string }> = [
  {
    id: 'whatsapp_regional',
    label: 'WhatsApp Dispatch Slip',
    description: 'Short, friendly confirmation for distributor & truck driver',
  },
  {
    id: 'accountant_gst_memo',
    label: 'GST & Tally Memo',
    description: 'Reconciliation-ready summary with GSTIN, subtotal & tax',
  },
  {
    id: 'executive_brief',
    label: 'Executive Shift Brief',
    description: 'Throughput, automation ratio & reorder alerts for leadership',
  },
  {
    id: 'exception_audit',
    label: 'Exception & HITL Audit',
    description: 'Compliance report on credit overrides, duplicates & reversals',
  },
];

const LANGUAGES = [
  'Hinglish (Hindi + English)',
  'Tanglish (Tamil + English)',
  'Hindi (Devanagari)',
  'Tamil',
  'Marathi-English',
  'Gujarati-English',
  'Formal Business English',
];

export const ChannelOutputsView: React.FC<ChannelOutputsViewProps> = ({ transactions }) => {
  const [format, setFormat] = useState<ChannelFormat>('whatsapp_regional');
  const [targetLanguage, setTargetLanguage] = useState(LANGUAGES[0]);
  const [selectedTxnId, setSelectedTxnId] = useState<string>('ALL');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<GeneratedOutput | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);
    setCopied(false);
    try {
      const res = await fetch('/api/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          targetLanguage,
          transactionId: selectedTxnId === 'ALL' ? undefined : selectedTxnId,
        }),
      });
      const data = (await res.json()) as GeneratedOutput & { error?: string };
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to generate channel output.');
      }
      setOutput(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate transformation.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked in iframe; silently ignore
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Configuration Controls */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div>
          <h1 className="text-base font-semibold text-slate-900">
            Multi-Audience Channel Transformation
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Convert voice-captured ERP entries into ready-to-send updates across languages and teams
          </p>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-800">
            Target Output Format
          </label>
          <div className="space-y-1.5">
            {FORMAT_OPTIONS.map((opt) => {
              const active = format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#0F766E]/5 border-[#0F766E] text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{opt.description}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="target-lang" className="block text-xs font-semibold text-slate-800">
            Output Language / Register
          </label>
          <select
            id="target-lang"
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-[#0F766E]"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="source-txn" className="block text-xs font-semibold text-slate-800">
            Source Scope
          </label>
          <select
            id="source-txn"
            value={selectedTxnId}
            onChange={(e) => setSelectedTxnId(e.target.value)}
            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:border-[#0F766E]"
          >
            <option value="ALL">Entire Recent Shift Batch ({transactions.length} vouchers)</option>
            {transactions.map((t) => (
              <option key={t.id} value={t.id}>
                {t.voucherNo} — {t.partyName} (₹{t.totalInr.toLocaleString('en-IN')})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={isGenerating}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
          {isGenerating ? 'Generating with Gemini…' : 'Generate Channel Output'}
        </button>

        {error && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
      </section>

      {/* Right: Rendered Output Preview */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 min-h-[440px] flex flex-col justify-between">
        {!output ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-16 px-6">
            <h2 className="text-sm font-semibold text-slate-900">
              Ready to transform live ERP actions
            </h2>
            <p className="text-xs text-slate-500 mt-1.5 max-w-md leading-relaxed">
              Select a target format and regional language on the left, then click Generate Channel Output to convert your spoken ledger transactions into distributor WhatsApp slips, GST memos, or executive digests.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-slate-200">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">{output.title}</h2>
                <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                  <span>{output.audience}</span>
                  <span aria-hidden="true">·</span>
                  <span>{output.channel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{output.latencyMs} ms</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Text'}
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap font-sans">
              {output.content}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
