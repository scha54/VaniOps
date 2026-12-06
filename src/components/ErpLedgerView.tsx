import React, { useMemo, useState } from 'react';
import { Check, RotateCcw, Search } from 'lucide-react';
import { ErpTransaction, InventoryItem, PartyAccount, TransactionStatus } from '../types/vaniops';

interface ErpLedgerViewProps {
  inventory: InventoryItem[];
  parties: PartyAccount[];
  transactions: ErpTransaction[];
  onCommitStaged: (txnId: string) => Promise<void>;
  onUndoTransaction: (txnId: string) => Promise<void>;
  onResolveHitl: (txnId: string, decision: 'APPROVE' | 'REJECT', note?: string) => Promise<void>;
}

const STATUS_META: Record<TransactionStatus, { label: string; className: string }> = {
  COMMITTED: { label: 'Committed', className: 'text-emerald-700' },
  STAGED_READBACK: { label: 'Awaiting Read-Back', className: 'text-[#0F766E]' },
  PENDING_HITL: { label: 'Pending HITL Approval', className: 'text-amber-700' },
  REJECTED: { label: 'Rejected', className: 'text-red-700' },
  REVERSED: { label: 'Reversed (Undone)', className: 'text-slate-500' },
};

export const ErpLedgerView: React.FC<ErpLedgerViewProps> = ({
  inventory,
  parties,
  transactions,
  onCommitStaged,
  onUndoTransaction,
  onResolveHitl,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TransactionStatus>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredTxns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.voucherNo.toLowerCase().includes(q) ||
        t.partyName.toLowerCase().includes(q) ||
        t.languageDetected.toLowerCase().includes(q) ||
        t.items.some(
          (i) => i.itemName.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q)
        )
      );
    });
  }, [transactions, searchQuery, statusFilter]);

  const handleAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Transactions & GST Voucher Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-base font-semibold text-slate-900">
              Verified ERP Vouchers & Dispatch Ledger
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Voice-originated GST invoices, credit khata postings, policy flags, and reversible commits
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search voucher, party, SKU..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0F766E] w-52"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['ALL', 'COMMITTED', 'PENDING_HITL', 'STAGED_READBACK', 'REVERSED'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === st
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'ALL'
                      ? 'All'
                      : st === 'COMMITTED'
                      ? 'Committed'
                      : st === 'PENDING_HITL'
                      ? 'HITL'
                      : st === 'STAGED_READBACK'
                      ? 'Staged'
                      : 'Reversed'}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4">Voucher / Ticket</th>
                <th className="py-2.5 px-4">Party & Language</th>
                <th className="py-2.5 px-4">Line Items</th>
                <th className="py-2.5 px-4 text-right">Total (incl. GST)</th>
                <th className="py-2.5 px-4">Status & Audit</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredTxns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No ERP vouchers match the current filter.
                  </td>
                </tr>
              ) : (
                filteredTxns.map((txn) => {
                  const meta = STATUS_META[txn.status];
                  return (
                    <tr key={txn.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {txn.voucherNo}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {txn.dispatchTicketId ? `${txn.dispatchTicketId} · ` : ''}
                          {txn.paymentMode.replace('_', ' ')}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="font-medium text-slate-900">{txn.partyName}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {txn.languageDetected} · {txn.noiseProfile}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        {txn.items.map((item, idx) => (
                          <div key={idx} className="text-slate-700">
                            <span className="font-mono tabular-nums font-medium">
                              {item.quantity} {item.unit}
                            </span>{' '}
                            {item.itemName}
                          </div>
                        ))}
                        {txn.policyFlags.length > 0 && (
                          <div className="text-[11px] text-amber-700 mt-1">
                            Policy: {txn.policyFlags.map((f) => f.code.replace(/_/g, ' ')).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          ₹{txn.totalInr.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          GST ₹{txn.gstInr.toLocaleString('en-IN')}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className={`font-semibold ${meta.className}`}>{meta.label}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {txn.hitlResolvedBy
                            ? `Reviewed by ${txn.hitlResolvedBy}`
                            : `AI Cost ₹${txn.estimatedAiCostInr.toFixed(2)} · ${txn.handlingSeconds}s`}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {txn.status === 'STAGED_READBACK' && (
                            <button
                              type="button"
                              disabled={busyId === txn.id}
                              onClick={() => handleAction(txn.id, () => onCommitStaged(txn.id))}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" />
                              Commit
                            </button>
                          )}
                          {txn.status === 'PENDING_HITL' && (
                            <button
                              type="button"
                              disabled={busyId === txn.id}
                              onClick={() =>
                                handleAction(txn.id, () => onResolveHitl(txn.id, 'APPROVE'))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" />
                              Approve
                            </button>
                          )}
                          {(txn.status === 'COMMITTED' || txn.status === 'STAGED_READBACK') && (
                            <button
                              type="button"
                              disabled={busyId === txn.id}
                              onClick={() =>
                                handleAction(txn.id, () => onUndoTransaction(txn.id))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Undo
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Inventory Stock & Party Khata Side-by-Side */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Live Warehouse Inventory */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Live Warehouse Inventory & Vernacular SKU Map
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time stock levels updated atomically on voice commits and reversals
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">SKU & Product</th>
                  <th className="py-2.5 px-4">Warehouse Bin</th>
                  <th className="py-2.5 px-4 text-right">On Hand</th>
                  <th className="py-2.5 px-4 text-right">Unit Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {inventory.map((item) => {
                  const low = item.stockQty <= item.reorderPoint;
                  return (
                    <tr key={item.sku} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          <span className="font-mono">{item.sku}</span> · HSN {item.hsnCode} · Aliases:{' '}
                          {item.localAliases.slice(0, 4).join(', ')}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {item.warehouseBin}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div
                          className={`font-mono font-semibold tabular-nums ${
                            low ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {item.stockQty.toLocaleString('en-IN')} {item.unit}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {low ? 'Below reorder' : `Min ${item.reorderPoint}`}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="font-mono text-slate-900 tabular-nums">
                          ₹{item.unitPriceInr.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          GST {item.gstRatePct}%
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Party Accounts & Credit Limit Guardrails */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Party Khata & Credit Limit Guardrails
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live credit exposure checked automatically before every dispatch
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {parties.map((party) => {
              const pct = Math.min(
                100,
                Math.round((party.outstandingInr / Math.max(1, party.creditLimitInr)) * 100)
              );
              const available = Math.max(0, party.creditLimitInr - party.outstandingInr);
              const nearLimit = pct >= 85;
              return (
                <div key={party.id} className="px-5 py-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {party.name} · {party.city}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        GSTIN {party.gstin} · {party.preferredLanguage}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs font-mono font-semibold tabular-nums ${
                          nearLimit ? 'text-amber-700' : 'text-slate-900'
                        }`}
                      >
                        ₹{party.outstandingInr.toLocaleString('en-IN')} / ₹
                        {party.creditLimitInr.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        Avail. ₹{available.toLocaleString('en-IN')} ({pct}% used)
                      </div>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 90 ? 'bg-red-600' : pct >= 80 ? 'bg-amber-500' : 'bg-[#0F766E]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
