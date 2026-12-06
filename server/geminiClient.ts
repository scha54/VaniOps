import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';
import { erpStore } from './erpStore.ts';
import type { ChannelFormat, TransactionType } from '../src/types/vaniops.ts';

const apiKey = process.env.GEMINI_API_KEY;

export const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client required for Gemini Live API (BidiGenerateContent) on SDK 3.x
export const liveAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const VANIOPS_SYSTEM_INSTRUCTION = `You are VaniOps, a real-time Voice-First Agentic Operations Copilot built for Indian MSME and enterprise warehouse, mandi, textile, and pharma dispatch teams.

YOUR ROLE:
You are an action-oriented ERP operations agent, NEVER a passive chatbot. You convert noisy, regional, code-switched field speech (Hinglish, Tanglish, Marathi-English, Gujarati-English, Bengali-English, and Indian English) into verified ERP inventory, GST invoice, and ledger transactions.

CRITICAL WORKFLOW RULES:
1. Understand vernacular units and Indian business terms fluently: bori (25kg rice bag), dabba/tin (15L oil), katta (50kg cement), thaan/meter (cotton fabric), peti/box (pharma), udhaar/khata (credit account), maal bhejo/dispatch pannunga (dispatch sale), maal aaya (stock receipt).
2. Handle mid-sentence interruptions and spoken corrections gracefully! If the operator corrects a quantity mid-sentence ("50 nahi, 35 bori karo"), immediately adopt the corrected value and acknowledge briefly.
3. ALWAYS call tools to verify real inventory and party credit limits BEFORE quoting numbers or staging orders:
   - First call lookup_inventory and lookup_party_ledger if you need exact SKU, stock, or credit limit details.
   - Then call check_policy_and_stage_transaction to run automated policy guards (stock check, credit limit check, duplicate detection, ₹75,000 high-value gate).
4. TRANSACTION SAFETY (MANDATORY SPOKEN READ-BACK):
   - If check_policy_and_stage_transaction returns needsReadbackConfirmation=true, read back the concise summary (party name, corrected quantities, total INR with GST, voucher ID) in the SAME language/code-switch the operator spoke (e.g. Hinglish or Tanglish), and ask them to say "Confirm" or "Haan post karo".
   - ONLY call commit_transaction AFTER the operator confirms your read-back!
   - If check_policy_and_stage_transaction returns needsHumanApproval=true (credit limit exceeded, duplicate detected, low stock, or > ₹75,000), DO NOT call commit_transaction. Clearly explain the exact policy exception to the operator and inform them it has been escalated to Operations Manager Priya Sharma for one-click approval.
5. UNDO / REVERSAL:
   - If the operator asks to undo, cancel, or reverse a recent entry ("galti ho gayi, pichla cancel karo"), immediately call undo_transaction and confirm stock and ledger were restored.
6. COMMUNICATION STYLE:
   - Keep spoken replies crisp, warm, natural, and under 2–3 short sentences so field staff in noisy loading bays can act quickly.
   - Mirror the operator's regional code-switch naturally (Hinglish if they speak Hinglish, Tanglish if they speak Tanglish, English if they speak English).`;

export const VANIOPS_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'lookup_inventory',
    description:
      'Search live warehouse inventory by SKU code, product name, or regional alias (e.g. basmati, bori, sarson tel, dabba, cotton, thuni, cement, katta, haldi, paracetamol).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Product name, SKU code, regional alias, or "all" to list all SKUs.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'lookup_party_ledger',
    description:
      'Look up a customer/distributor party account, credit limit, current outstanding khata balance, GSTIN, and recent orders.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Party name, city, or ID (e.g. Ramesh Traders, Sri Murugan Textiles, Patel Agro, Bhowmik Pharma, Deshmukh Infra).',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'check_policy_and_stage_transaction',
    description:
      'Validate stock availability, credit limits, duplicate orders, and ₹75,000 policy threshold, then stage the ERP transaction for spoken read-back or Human-in-the-Loop manager approval.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        type: {
          type: Type.STRING,
          description: 'One of DISPATCH_SALE, STOCK_RECEIPT, PAYMENT_RECEIPT, RETURN_ADJUSTMENT.',
        },
        partyQuery: {
          type: Type.STRING,
          description: 'Customer or supplier party name.',
        },
        items: {
          type: Type.ARRAY,
          description: 'List of SKUs and verified final quantities after any spoken corrections.',
          items: {
            type: Type.OBJECT,
            properties: {
              skuOrName: {
                type: Type.STRING,
                description: 'SKU code or item name/alias.',
              },
              quantity: {
                type: Type.NUMBER,
                description: 'Positive numeric quantity.',
              },
            },
            required: ['skuOrName', 'quantity'],
          },
        },
        paymentMode: {
          type: Type.STRING,
          description: 'One of CREDIT_KHATA, UPI, NEFT, CASH. Default CREDIT_KHATA.',
        },
        languageDetected: {
          type: Type.STRING,
          description: 'Detected language/code-switch, e.g. Hinglish, Tanglish, Marathi-English, Gujarati-English, English.',
        },
        sourceTranscript: {
          type: Type.STRING,
          description: 'Short verbatim summary of what the operator spoke.',
        },
        acousticConfidence: {
          type: Type.NUMBER,
          description: 'Optional confidence score between 0 and 1 if audio sounded noisy or uncertain.',
        },
      },
      required: ['type', 'partyQuery', 'items'],
    },
  },
  {
    name: 'commit_transaction',
    description:
      'Commit a previously staged ERP transaction AFTER the operator confirms the spoken read-back. Atomically updates inventory stock, party khata ledger, and generates dispatch ticket.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        transactionId: {
          type: Type.STRING,
          description: 'The transaction ID (e.g. TXN-2603) or voucherNo (e.g. VOP-2026-0843).',
        },
      },
      required: ['transactionId'],
    },
  },
  {
    name: 'undo_transaction',
    description:
      'Reverse a committed or staged transaction, restoring inventory quantities and party ledger balances.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        transactionId: {
          type: Type.STRING,
          description: 'Optional transaction ID or voucher number. If omitted, reverses the most recent active transaction.',
        },
        reason: {
          type: Type.STRING,
          description: 'Reason for reversal.',
        },
      },
    },
  },
];

export function executeErpTool(
  name: string,
  args: Record<string, unknown>,
  context?: { noiseProfile?: string }
): Record<string, unknown> {
  const start = Date.now();
  switch (name) {
    case 'lookup_inventory': {
      const query = String(args.query ?? 'all');
      const items = erpStore.lookupInventory(query);
      erpStore.addTrace({
        stage: 'TOOL_CALL',
        title: `Inventory lookup: "${query}"`,
        detail:
          items.length > 0
            ? items.map((i) => `${i.sku} (${i.stockQty} ${i.unit} @ ₹${i.unitPriceInr})`).join(' · ')
            : 'No matching SKU found',
        toolName: 'lookup_inventory',
        latencyMs: Math.max(12, Date.now() - start),
        status: items.length > 0 ? 'completed' : 'warning',
      });
      return { ok: true, count: items.length, items };
    }

    case 'lookup_party_ledger': {
      const query = String(args.query ?? 'all');
      const parties = erpStore.lookupParty(query).map((p) => ({
        ...p,
        availableCreditInr: Math.max(0, p.creditLimitInr - p.outstandingInr),
        recentTransactions: erpStore.getRecentPartyTransactions(p.id).map((t) => ({
          id: t.id,
          voucherNo: t.voucherNo,
          totalInr: t.totalInr,
          status: t.status,
          items: t.items.map((i) => `${i.quantity} ${i.unit} ${i.sku}`),
        })),
      }));
      erpStore.addTrace({
        stage: 'TOOL_CALL',
        title: `Party ledger lookup: "${query}"`,
        detail:
          parties.length > 0
            ? `${parties[0].name} · Balance ₹${parties[0].outstandingInr.toLocaleString('en-IN')} / Limit ₹${parties[0].creditLimitInr.toLocaleString('en-IN')}`
            : 'No matching party account found',
        toolName: 'lookup_party_ledger',
        latencyMs: Math.max(14, Date.now() - start),
        status: parties.length > 0 ? 'completed' : 'warning',
      });
      return { ok: true, count: parties.length, parties };
    }

    case 'check_policy_and_stage_transaction': {
      const rawType = String(args.type ?? 'DISPATCH_SALE').toUpperCase();
      const validTypes: TransactionType[] = [
        'DISPATCH_SALE',
        'STOCK_RECEIPT',
        'PAYMENT_RECEIPT',
        'RETURN_ADJUSTMENT',
      ];
      const type: TransactionType = validTypes.includes(rawType as TransactionType)
        ? (rawType as TransactionType)
        : 'DISPATCH_SALE';

      const rawItems = Array.isArray(args.items) ? args.items : [];
      const items = rawItems.map((it: Record<string, unknown>) => ({
        skuOrName: String(it.skuOrName ?? ''),
        quantity: Number(it.quantity ?? 0),
      }));

      const rawPayment = String(args.paymentMode ?? 'CREDIT_KHATA').toUpperCase();
      const validPayments = ['CREDIT_KHATA', 'UPI', 'NEFT', 'CASH'] as const;
      const paymentMode = validPayments.includes(rawPayment as (typeof validPayments)[number])
        ? (rawPayment as (typeof validPayments)[number])
        : 'CREDIT_KHATA';

      const result = erpStore.stageTransaction({
        type,
        partyQuery: String(args.partyQuery ?? ''),
        items,
        paymentMode,
        languageDetected: args.languageDetected ? String(args.languageDetected) : undefined,
        sourceTranscript: args.sourceTranscript ? String(args.sourceTranscript) : undefined,
        noiseProfile: context?.noiseProfile || 'Live Field Audio',
        acousticConfidence:
          typeof args.acousticConfidence === 'number' ? args.acousticConfidence : undefined,
      });

      return result;
    }

    case 'commit_transaction': {
      const transactionId = String(args.transactionId ?? '');
      return erpStore.commitTransaction(transactionId, 'Spoken Read-Back Confirmed');
    }

    case 'undo_transaction': {
      const transactionId = args.transactionId ? String(args.transactionId) : undefined;
      const reason = args.reason ? String(args.reason) : 'Operator voice undo request';
      return erpStore.undoTransaction(transactionId, reason);
    }

    default:
      return { ok: false, error: `Unknown tool: ${name}` };
  }
}

export async function generateChannelTransformation(params: {
  format: ChannelFormat;
  targetLanguage: string;
  transactionId?: string;
}): Promise<{ title: string; audience: string; channel: string; content: string; latencyMs: number }> {
  const start = Date.now();
  const snap = erpStore.getSnapshot();
  const targetTxns = params.transactionId
    ? snap.transactions.filter((t) => t.id === params.transactionId)
    : snap.transactions.slice(0, 5);

  const formatSpecs: Record<
    ChannelFormat,
    { title: string; audience: string; channel: string; prompt: string }
  > = {
    whatsapp_regional: {
      title: 'WhatsApp Dispatch & Khata Slip',
      audience: 'Distributor & Transport Driver',
      channel: 'WhatsApp Business',
      prompt: `Write a crisp, friendly WhatsApp dispatch confirmation message in ${params.targetLanguage} for the distributor and driver. Include voucher number, party name, itemized quantities, total INR (GST included), dispatch ticket, and warehouse bay pickup note. Keep it practical, clear, and ready to send without markdown code fences.`,
    },
    accountant_gst_memo: {
      title: 'GST & Tally Ledger Posting Memo',
      audience: 'Chartered Accountant / Finance Team',
      channel: 'ERP Accounting Digest',
      prompt: `Write a structured GST accounting summary in ${params.targetLanguage} suitable for Tally / Zoho Books reconciliation. List each voucher, party GSTIN if available, subtotal, GST component, total value in INR, payment mode, and status (Committed / Pending HITL / Reversed). Avoid fluff.`,
    },
    executive_brief: {
      title: 'Operations Director Shift Brief',
      audience: 'VP Operations / Plant Head',
      channel: 'Email / Leadership Brief',
      prompt: `Write an executive shift summary in ${params.targetLanguage} covering throughput, total INR volume processed, automation rate vs human-in-the-loop escalations, inventory items approaching reorder levels, and cost savings vs manual ERP entry.`,
    },
    exception_audit: {
      title: 'Policy Exception & HITL Compliance Audit',
      audience: 'Internal Audit & Credit Risk',
      channel: 'Compliance Log',
      prompt: `Write a concise compliance audit note in ${params.targetLanguage} focusing on all policy flags (credit limit overrides, high-value approvals, duplicate detections, reversals), supervisor decisions, and recommended credit/stock follow-ups.`,
    },
  };

  const spec = formatSpecs[params.format];

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `${spec.prompt}

ERP CONTEXT (LIVE DATA):
Transactions:
${JSON.stringify(targetTxns, null, 2)}

Parties:
${JSON.stringify(snap.parties, null, 2)}

Low/Current Inventory:
${JSON.stringify(
  snap.inventory.map((i) => ({
    sku: i.sku,
    name: i.name,
    stockQty: i.stockQty,
    reorderPoint: i.reorderPoint,
    warehouseBin: i.warehouseBin,
  })),
  null,
  2
)}

Session Metrics:
${JSON.stringify(snap.metrics, null, 2)}`,
    config: {
      systemInstruction:
        'You transform live Indian MSME voice-captured ERP operations into accurate, channel-ready business communications. Use only exact numbers from the provided ERP context.',
    },
  });

  const latencyMs = Math.max(10, Date.now() - start);
  return {
    title: spec.title,
    audience: spec.audience,
    channel: spec.channel,
    content: (response.text ?? 'Unable to generate summary.').trim(),
    latencyMs,
  };
}
