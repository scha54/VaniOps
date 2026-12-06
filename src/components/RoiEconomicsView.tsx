import React, { useMemo, useState } from 'react';
import { ErpTransaction, SessionMetrics } from '../types/vaniops';

interface RoiEconomicsViewProps {
  metrics: SessionMetrics;
  transactions: ErpTransaction[];
}

export const RoiEconomicsView: React.FC<RoiEconomicsViewProps> = ({ metrics, transactions }) => {
  // Interactive MSME / Enterprise Scale Modeler Controls
  const [monthlyTxns, setMonthlyTxns] = useState(12000);
  const [manualCostPerTxnInr, setManualCostPerTxnInr] = useState(24);
  const [manualErrorRatePct, setManualErrorRatePct] = useState(6.5);
  const [avgErrorReworkCostInr, setAvgErrorReworkCostInr] = useState(850);
  const [avgManualMinutes, setAvgManualMinutes] = useState(4.5);

  const model = useMemo(() => {
    // Transparent per-transaction AI unit cost breakdown (INR)
    const geminiLiveAudioInr = 0.62; // ~32s native audio-to-audio turn
    const adkToolOrchestrationInr = 0.24; // function calls + policy guardrails
    const cloudRunInfraInr = 0.14; // Express + WebSocket + DB write
    const voiceCostPerTxnInr = Number(
      (geminiLiveAudioInr + adkToolOrchestrationInr + cloudRunInfraInr).toFixed(2)
    );

    const manualLaborMonthlyInr = monthlyTxns * manualCostPerTxnInr;
    const manualErrorMonthlyInr =
      monthlyTxns * (manualErrorRatePct / 100) * avgErrorReworkCostInr;
    const totalManualMonthlyInr = manualLaborMonthlyInr + manualErrorMonthlyInr;

    const vaniopsAiMonthlyInr = monthlyTxns * voiceCostPerTxnInr;
    // Residual error rate after spoken read-back + policy guardrails (~0.6%)
    const residualErrorMonthlyInr = monthlyTxns * 0.006 * avgErrorReworkCostInr;
    // 14% HITL escalation review overhead (~₹5/escalated txn)
    const hitlOverheadMonthlyInr = monthlyTxns * 0.14 * 5;
    const totalVaniopsMonthlyInr =
      vaniopsAiMonthlyInr + residualErrorMonthlyInr + hitlOverheadMonthlyInr;

    const netMonthlySavingsInr = Math.max(0, totalManualMonthlyInr - totalVaniopsMonthlyInr);
    const netAnnualSavingsInr = netMonthlySavingsInr * 12;
    const costReductionPct = Math.round(
      ((totalManualMonthlyInr - totalVaniopsMonthlyInr) / Math.max(1, totalManualMonthlyInr)) *
        100
    );
    const hoursSavedMonthly = Math.round(
      (monthlyTxns * (avgManualMinutes - metrics.avgHandlingSeconds / 60)) / 60
    );
    const errorsAvoidedMonthly = Math.round(monthlyTxns * ((manualErrorRatePct - 0.6) / 100));
    // Assuming ₹1.8L one-time ERP connector onboarding
    const paybackDays = Math.max(
      4,
      Math.round((180000 / Math.max(1, netMonthlySavingsInr)) * 30)
    );

    return {
      geminiLiveAudioInr,
      adkToolOrchestrationInr,
      cloudRunInfraInr,
      voiceCostPerTxnInr,
      effectiveBlendedCostInr: Number((totalVaniopsMonthlyInr / monthlyTxns).toFixed(2)),
      totalManualMonthlyInr,
      totalVaniopsMonthlyInr,
      netMonthlySavingsInr,
      netAnnualSavingsInr,
      costReductionPct,
      hoursSavedMonthly,
      errorsAvoidedMonthly,
      paybackDays,
    };
  }, [
    monthlyTxns,
    manualCostPerTxnInr,
    manualErrorRatePct,
    avgErrorReworkCostInr,
    avgManualMinutes,
    metrics.avgHandlingSeconds,
  ]);

  const automationRatePct =
    metrics.completedTransactions > 0
      ? Math.round((metrics.automatedTransactions / metrics.completedTransactions) * 100)
      : 0;

  const avgSessionAiCost =
    transactions.length > 0
      ? (metrics.totalAiCostInr / transactions.length).toFixed(2)
      : '1.00';

  const languageCoverage = [
    {
      language: 'Hinglish (Hindi + English)',
      regions: 'NCR, Rajasthan, UP, MP',
      sampleTerms: 'bori, dabba, udhaar khata, maal bhejo',
      txnsInSession: transactions.filter((t) => t.languageDetected.toLowerCase().includes('hinglish') || t.languageDetected.toLowerCase().includes('hindi')).length,
    },
    {
      language: 'Tanglish (Tamil + English)',
      regions: 'Coimbatore, Tiruppur, Chennai, Erode',
      sampleTerms: 'thuni, meter, dispatch pannunga, manjal',
      txnsInSession: transactions.filter((t) => t.languageDetected.toLowerCase().includes('tanglish') || t.languageDetected.toLowerCase().includes('tamil')).length,
    },
    {
      language: 'Marathi-English',
      regions: 'Pune, Nashik, Mumbai, Nagpur',
      sampleTerms: 'katta, pathva, GST bill banva',
      txnsInSession: transactions.filter((t) => t.languageDetected.toLowerCase().includes('marathi')).length,
    },
    {
      language: 'Gujarati-English',
      regions: 'Surat, Ahmedabad, Rajkot',
      sampleTerms: 'mate, khata ma entry mukjo, tel dabba',
      txnsInSession: transactions.filter((t) => t.languageDetected.toLowerCase().includes('gujarati')).length,
    },
    {
      language: 'Bengali-English',
      regions: 'Kolkata, Howrah, Siliguri',
      sampleTerms: 'peti, cold rack, challan katao',
      txnsInSession: transactions.filter((t) => t.languageDetected.toLowerCase().includes('bengali')).length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Live Session Measured Value Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h1 className="text-base font-semibold text-slate-900">
              Live Session Operations & Unit Economics Report
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Measured directly from completed ERP workflows in this workspace
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            Processed Volume: ₹{metrics.totalValueProcessedInr.toLocaleString('en-IN')}
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 pt-4">
          <div>
            <div className="text-[11px] text-slate-500">Completed Txns</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {metrics.completedTransactions}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {metrics.reversalsHandled} reversed safely
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Straight-Through</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-[#0F766E] mt-1">
              {automationRatePct}%
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {metrics.hitlEscalations} HITL escalated
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Exceptions Caught</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-amber-700 mt-1">
              {metrics.exceptionsPrevented}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Credit / Dup / Value
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Avg Handle Time</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {metrics.avgHandlingSeconds}s
            </div>
            <div className="text-[11px] text-emerald-700 mt-0.5">
              vs {avgManualMinutes} min manual
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Avg AI Cost / Txn</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              ₹{avgSessionAiCost}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Total ₹{metrics.totalAiCostInr.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Languages Active</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
              {metrics.languagesUsed.length}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
              {metrics.languagesUsed.join(', ') || 'Multi-Indic'}
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Cost-per-Transaction & MSME Scale ROI Calculator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Interactive Assumptions */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              MSME & Enterprise Scale ROI Modeler
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust monthly dispatch volume and back-office benchmarks to model commercial ROI
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-700 font-medium">Monthly ERP Transactions</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {monthlyTxns.toLocaleString('en-IN')} / mo
                </span>
              </div>
              <input
                type="range"
                min={500}
                max={50000}
                step={500}
                value={monthlyTxns}
                onChange={(e) => setMonthlyTxns(Number(e.target.value))}
                className="w-full accent-[#0F766E]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-700 font-medium">Manual Entry Cost (Tally / ERP Clerk)</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  ₹{manualCostPerTxnInr} / txn
                </span>
              </div>
              <input
                type="range"
                min={12}
                max={45}
                step={1}
                value={manualCostPerTxnInr}
                onChange={(e) => setManualCostPerTxnInr(Number(e.target.value))}
                className="w-full accent-[#0F766E]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-700 font-medium">Manual Slip / WhatsApp Error Rate</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {manualErrorRatePct.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={12}
                step={0.5}
                value={manualErrorRatePct}
                onChange={(e) => setManualErrorRatePct(Number(e.target.value))}
                className="w-full accent-[#0F766E]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-700 font-medium">Avg Cost of Dispatch / Billing Error</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  ₹{avgErrorReworkCostInr.toLocaleString('en-IN')}
                </span>
              </div>
              <input
                type="range"
                min={400}
                max={2500}
                step={50}
                value={avgErrorReworkCostInr}
                onChange={(e) => setAvgErrorReworkCostInr(Number(e.target.value))}
                className="w-full accent-[#0F766E]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-700 font-medium">Manual Entry Time per Voucher</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {avgManualMinutes.toFixed(1)} min
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={8}
                step={0.5}
                value={avgManualMinutes}
                onChange={(e) => setAvgManualMinutes(Number(e.target.value))}
                className="w-full accent-[#0F766E]"
              />
            </div>
          </div>
        </div>

        {/* Right: Transparent Cost-per-Transaction & Savings Breakdown */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="text-xs text-slate-500">Projected Annual Savings</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0F766E] mt-1">
                ₹{(model.netAnnualSavingsInr / 100000).toFixed(1)}L
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                ₹{Math.round(model.netMonthlySavingsInr).toLocaleString('en-IN')} / month net
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Total Cost Reduction</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {model.costReductionPct}%
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Payback in ~{model.paybackDays} days
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Staff Effort & Errors Saved</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {model.hoursSavedMonthly.toLocaleString('en-IN')} hrs
              </div>
              <div className="text-[11px] text-emerald-700 font-mono tabular-nums mt-0.5">
                {model.errorsAvoidedMonthly.toLocaleString('en-IN')} errors avoided / mo
              </div>
            </div>
          </div>

          {/* Transparent Line-Item Cost Per Transaction Table */}
          <div>
            <h3 className="text-xs font-semibold text-slate-900 mb-3">
              Transparent Cost-Per-Transaction Breakdown (VaniOps vs Manual Back-Office)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                    <th className="py-2 pr-4 font-semibold">Cost Component</th>
                    <th className="py-2 px-4 text-right font-semibold">Per Transaction</th>
                    <th className="py-2 pl-4 text-right font-semibold">Monthly ({monthlyTxns.toLocaleString('en-IN')} txns)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-700">Gemini Live API (Native Audio-to-Audio)</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      ₹{model.geminiLiveAudioInr.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-700">
                      ₹{Math.round(monthlyTxns * model.geminiLiveAudioInr).toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-700">ADK Tool Orchestration & Policy Guards</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      ₹{model.adkToolOrchestrationInr.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-700">
                      ₹{Math.round(monthlyTxns * model.adkToolOrchestrationInr).toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-700">Cloud Run Compute & ERP Connector</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      ₹{model.cloudRunInfraInr.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-700">
                      ₹{Math.round(monthlyTxns * model.cloudRunInfraInr).toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/70 font-semibold">
                    <td className="py-2.5 pr-4 text-slate-900">Direct AI Infrastructure Cost / Txn</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#0F766E]">
                      ₹{model.voiceCostPerTxnInr.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-900">
                      ₹{Math.round(monthlyTxns * model.voiceCostPerTxnInr).toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-700">
                      Blended VaniOps Cost (incl. HITL review + 0.6% residual error)
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      ₹{model.effectiveBlendedCostInr.toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-900">
                      ₹{Math.round(model.totalVaniopsMonthlyInr).toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 text-slate-500">
                      Baseline Manual Back-Office Cost (labor + {manualErrorRatePct.toFixed(1)}% rework)
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                      ₹{(model.totalManualMonthlyInr / monthlyTxns).toFixed(2)}
                    </td>
                    <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-500">
                      ₹{Math.round(model.totalManualMonthlyInr).toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Vernacular & Regional Coverage Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Vernacular & Code-Switched Language Coverage
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Active regional dialect support with domain-specific Indian MSME trade vocabulary
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4">Language / Code-Switch</th>
                <th className="py-2.5 px-4">Primary Industrial Corridors</th>
                <th className="py-2.5 px-4">Recognized Field Trade Vocabulary</th>
                <th className="py-2.5 px-4 text-right">Session Vouchers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {languageCoverage.map((row) => (
                <tr key={row.language} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4 font-medium text-slate-900">{row.language}</td>
                  <td className="py-3 px-4 text-slate-600">{row.regions}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                    {row.sampleTerms}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {row.txnsInSession}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
