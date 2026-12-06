import type {
  AgentTraceStep,
  ErpSnapshot,
  ErpTransaction,
  InventoryItem,
  PartyAccount,
  PolicyFlag,
  SessionMetrics,
  TransactionLineItem,
  TransactionType,
} from '../src/types/vaniops.ts';

function createInitialInventory(): InventoryItem[] {
  return [
    {
      sku: 'SKU-BAS-25',
      name: '1121 Steam Basmati Rice (25kg Bori)',
      localAliases: ['basmati', 'chawal', 'bori', 'rice', 'arisi', 'tandul', 'chal'],
      unit: 'bori',
      stockQty: 180,
      reorderPoint: 40,
      unitPriceInr: 2450,
      gstRatePct: 5,
      hsnCode: '10063020',
      warehouseBin: 'Jaipur Bay A2',
    },
    {
      sku: 'SKU-OIL-15',
      name: 'Kachi Ghani Mustard Oil (15L Dabba)',
      localAliases: ['mustard', 'sarson', 'tel', 'dabba', 'tin', 'oil', 'ennai'],
      unit: 'dabba',
      stockQty: 95,
      reorderPoint: 25,
      unitPriceInr: 2180,
      gstRatePct: 5,
      hsnCode: '15149120',
      warehouseBin: 'Jaipur Bay B1',
    },
    {
      sku: 'SKU-COT-100',
      name: 'Combed 40s Cotton Grey Fabric',
      localAliases: ['cotton', 'fabric', 'thuni', 'kapda', 'thaan', 'meter', 'cloth'],
      unit: 'meters',
      stockQty: 420,
      reorderPoint: 100,
      unitPriceInr: 145,
      gstRatePct: 5,
      hsnCode: '52081190',
      warehouseBin: 'Coimbatore Mill Bay 3',
    },
    {
      sku: 'SKU-CEM-50',
      name: 'OPC 53 Grade Cement (50kg Katta)',
      localAliases: ['cement', 'katta', 'simint', 'bag', 'opc'],
      unit: 'katta',
      stockQty: 640,
      reorderPoint: 150,
      unitPriceInr: 395,
      gstRatePct: 28,
      hsnCode: '25232910',
      warehouseBin: 'Pune Yard C4',
    },
    {
      sku: 'SKU-TUR-20',
      name: 'Salem Whole Turmeric (20kg Bag)',
      localAliases: ['turmeric', 'haldi', 'manjal', 'spice', 'salem'],
      unit: 'bags',
      stockQty: 52,
      reorderPoint: 20,
      unitPriceInr: 3120,
      gstRatePct: 5,
      hsnCode: '09103020',
      warehouseBin: 'Erode Spice Depot',
    },
    {
      sku: 'SKU-PAR-500',
      name: 'Paracetamol 650mg Strip Box (100x10)',
      localAliases: ['paracetamol', 'tablet', 'medicine', 'peti', 'pharma', 'dolo'],
      unit: 'boxes',
      stockQty: 38,
      reorderPoint: 15,
      unitPriceInr: 1850,
      gstRatePct: 12,
      hsnCode: '30049099',
      warehouseBin: 'Kolkata Cold Rack D1',
    },
  ];
}

function createInitialParties(): PartyAccount[] {
  return [
    {
      id: 'PTY-RAM',
      name: 'Ramesh Traders',
      city: 'Jaipur',
      gstin: '08AABCR4521K1Z5',
      creditLimitInr: 250000,
      outstandingInr: 118000,
      preferredLanguage: 'Hinglish',
      phone: '+91 98290 44120',
    },
    {
      id: 'PTY-MUR',
      name: 'Sri Murugan Textiles',
      city: 'Coimbatore',
      gstin: '33AADCS8812M1Z9',
      creditLimitInr: 150000,
      outstandingInr: 136000,
      preferredLanguage: 'Tanglish',
      phone: '+91 98422 71035',
    },
    {
      id: 'PTY-PAT',
      name: 'Patel Agro Distributors',
      city: 'Surat',
      gstin: '24AAFCP9043H1Z2',
      creditLimitInr: 400000,
      outstandingInr: 84500,
      preferredLanguage: 'Gujarati-English',
      phone: '+91 98251 60912',
    },
    {
      id: 'PTY-BHO',
      name: 'Bhowmik Pharma Agency',
      city: 'Kolkata',
      gstin: '19ABICB7731P1Z7',
      creditLimitInr: 300000,
      outstandingInr: 192000,
      preferredLanguage: 'Bengali-English',
      phone: '+91 98301 55218',
    },
    {
      id: 'PTY-DES',
      name: 'Deshmukh Infra Supplies',
      city: 'Pune',
      gstin: '27AAECD6124L1Z3',
      creditLimitInr: 500000,
      outstandingInr: 210000,
      preferredLanguage: 'Marathi-English',
      phone: '+91 98220 38840',
    },
  ];
}

function createInitialTransactions(): ErpTransaction[] {
  const now = Date.now();
  return [
    {
      id: 'TXN-2601',
      voucherNo: 'VOP-2026-0841',
      type: 'DISPATCH_SALE',
      partyId: 'PTY-PAT',
      partyName: 'Patel Agro Distributors',
      items: [
        {
          sku: 'SKU-OIL-15',
          itemName: 'Kachi Ghani Mustard Oil (15L Dabba)',
          quantity: 20,
          unit: 'dabba',
          unitPriceInr: 2180,
          gstRatePct: 5,
          lineTotalInr: 43600,
        },
      ],
      subtotalInr: 43600,
      gstInr: 2180,
      totalInr: 45780,
      paymentMode: 'CREDIT_KHATA',
      status: 'COMMITTED',
      languageDetected: 'Gujarati-English',
      sourceTranscript: 'Patel Agro Surat mate 20 dabba sarson tel dispatch kari do, khata ma entry mukjo.',
      noiseProfile: 'Loading Bay (68 dB)',
      policyFlags: [],
      requiresHitl: false,
      dispatchTicketId: 'DSP-9041',
      createdAt: new Date(now - 42 * 60 * 1000).toISOString(),
      committedAt: new Date(now - 41 * 60 * 1000).toISOString(),
      handlingSeconds: 24,
      estimatedAiCostInr: 0.92,
    },
    {
      id: 'TXN-2602',
      voucherNo: 'VOP-2026-0842',
      type: 'DISPATCH_SALE',
      partyId: 'PTY-DES',
      partyName: 'Deshmukh Infra Supplies',
      items: [
        {
          sku: 'SKU-CEM-50',
          itemName: 'OPC 53 Grade Cement (50kg Katta)',
          quantity: 150,
          unit: 'katta',
          unitPriceInr: 395,
          gstRatePct: 28,
          lineTotalInr: 59250,
        },
      ],
      subtotalInr: 59250,
      gstInr: 16590,
      totalInr: 75840,
      paymentMode: 'CREDIT_KHATA',
      status: 'COMMITTED',
      languageDetected: 'Marathi-English',
      sourceTranscript: 'Deshmukh Infra Pune la 150 katta OPC cement pathva, GST bill banva.',
      noiseProfile: 'Warehouse Forklift (74 dB)',
      policyFlags: [
        {
          code: 'HIGH_VALUE_APPROVAL',
          severity: 'warning',
          message: 'Order value ₹75,840 exceeded ₹75,000 auto-commit policy threshold.',
        },
      ],
      requiresHitl: true,
      hitlReason: 'High-value credit dispatch above ₹75,000 threshold',
      hitlResolvedBy: 'Priya Sharma (Ops Manager)',
      hitlDecisionNote: 'Verified regular infrastructure buyer; approved.',
      dispatchTicketId: 'DSP-9042',
      createdAt: new Date(now - 18 * 60 * 1000).toISOString(),
      committedAt: new Date(now - 16 * 60 * 1000).toISOString(),
      handlingSeconds: 38,
      estimatedAiCostInr: 1.18,
    },
  ];
}

function createInitialTrace(): AgentTraceStep[] {
  const now = Date.now();
  return [
    {
      id: 'TRC-101',
      timestamp: new Date(now - 18 * 60 * 1000).toISOString(),
      stage: 'ASR_INTENT',
      title: 'Marathi-English dispatch intent parsed',
      detail: 'Deshmukh Infra Supplies · 150 katta OPC 53 Cement · Credit Khata',
      latencyMs: 310,
      status: 'completed',
    },
    {
      id: 'TRC-102',
      timestamp: new Date(now - 17.5 * 60 * 1000).toISOString(),
      stage: 'POLICY_GUARD',
      title: 'High-value threshold flagged (₹75,840 > ₹75,000)',
      detail: 'Escalated to Ops Manager Priya Sharma before ERP ledger commit',
      toolName: 'check_policy_and_stage_transaction',
      latencyMs: 42,
      status: 'warning',
    },
    {
      id: 'TRC-103',
      timestamp: new Date(now - 16 * 60 * 1000).toISOString(),
      stage: 'ERP_COMMIT',
      title: 'Voucher VOP-2026-0842 committed & DSP-9042 issued',
      detail: 'Stock decremented by 150 katta · Party ledger updated to ₹2,10,000',
      toolName: 'commit_transaction',
      latencyMs: 38,
      status: 'completed',
    },
  ];
}

class ErpStore {
  private inventory: InventoryItem[] = createInitialInventory();
  private parties: PartyAccount[] = createInitialParties();
  private transactions: ErpTransaction[] = createInitialTransactions();
  private trace: AgentTraceStep[] = createInitialTrace();
  private responseLatenciesMs: number[] = [420, 385];
  private toolLatenciesMs: number[] = [42, 38];
  private txnCounter = 2603;
  private voucherCounter = 843;
  private dispatchCounter = 9043;
  private traceCounter = 104;
  private listeners: Set<(snapshot: ErpSnapshot) => void> = new Set();

  subscribe(listener: (snapshot: ErpSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      try {
        listener(snap);
      } catch {
        // ignore listener errors
      }
    }
  }

  reset() {
    this.inventory = createInitialInventory();
    this.parties = createInitialParties();
    this.transactions = createInitialTransactions();
    this.trace = createInitialTrace();
    this.responseLatenciesMs = [420, 385];
    this.toolLatenciesMs = [42, 38];
    this.txnCounter = 2603;
    this.voucherCounter = 843;
    this.dispatchCounter = 9043;
    this.traceCounter = 104;
    this.emit();
  }

  recordResponseLatency(ms: number) {
    if (Number.isFinite(ms) && ms > 0 && ms < 30000) {
      this.responseLatenciesMs.push(Math.round(ms));
      if (this.responseLatenciesMs.length > 50) this.responseLatenciesMs.shift();
      this.emit();
    }
  }

  addTrace(step: Omit<AgentTraceStep, 'id' | 'timestamp'>): AgentTraceStep {
    const full: AgentTraceStep = {
      ...step,
      id: `TRC-${this.traceCounter++}`,
      timestamp: new Date().toISOString(),
    };
    this.trace = [full, ...this.trace].slice(0, 60);
    if (step.toolName && step.latencyMs > 0) {
      this.toolLatenciesMs.push(step.latencyMs);
      if (this.toolLatenciesMs.length > 50) this.toolLatenciesMs.shift();
    }
    this.emit();
    return full;
  }

  lookupInventory(query: string): InventoryItem[] {
    const q = (query || '').trim().toLowerCase();
    if (!q || q === 'all') return this.inventory;
    return this.inventory.filter(
      (item) =>
        item.sku.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.unit.toLowerCase().includes(q) ||
        item.localAliases.some((a) => q.includes(a) || a.includes(q))
    );
  }

  lookupParty(query: string): PartyAccount[] {
    const q = (query || '').trim().toLowerCase();
    if (!q || q === 'all') return this.parties;
    return this.parties.filter(
      (p) =>
        p.id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.gstin.toLowerCase().includes(q)
    );
  }

  getRecentPartyTransactions(partyId: string): ErpTransaction[] {
    return this.transactions.filter((t) => t.partyId === partyId).slice(0, 5);
  }

  stageTransaction(params: {
    type: TransactionType;
    partyQuery: string;
    items: Array<{ skuOrName: string; quantity: number }>;
    paymentMode?: 'CREDIT_KHATA' | 'UPI' | 'NEFT' | 'CASH';
    languageDetected?: string;
    sourceTranscript?: string;
    noiseProfile?: string;
    acousticConfidence?: number;
  }): {
    ok: boolean;
    error?: string;
    transaction?: ErpTransaction;
    policyFlags: PolicyFlag[];
    needsHumanApproval: boolean;
    needsReadbackConfirmation: boolean;
    summaryForVoice: string;
  } {
    const start = Date.now();
    const matchedParties = this.lookupParty(params.partyQuery);
    if (matchedParties.length === 0) {
      return {
        ok: false,
        error: `Party "${params.partyQuery}" not found in ERP master. Available parties: ${this.parties.map((p) => p.name).join(', ')}.`,
        policyFlags: [],
        needsHumanApproval: false,
        needsReadbackConfirmation: false,
        summaryForVoice: `I could not find ${params.partyQuery} in the ledger master. Could you repeat the party name?`,
      };
    }
    const party = matchedParties[0];

    if (!Array.isArray(params.items) || params.items.length === 0) {
      return {
        ok: false,
        error: 'At least one valid line item with positive quantity is required.',
        policyFlags: [],
        needsHumanApproval: false,
        needsReadbackConfirmation: false,
        summaryForVoice: 'Please tell me which item and quantity to log.',
      };
    }

    const lineItems: TransactionLineItem[] = [];
    const policyFlags: PolicyFlag[] = [];

    for (const reqItem of params.items) {
      const qty = Number(reqItem.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        return {
          ok: false,
          error: `Invalid quantity "${reqItem.quantity}" for "${reqItem.skuOrName}".`,
          policyFlags: [],
          needsHumanApproval: false,
          needsReadbackConfirmation: false,
          summaryForVoice: `The quantity for ${reqItem.skuOrName} sounded unclear. Please confirm the exact number.`,
        };
      }
      const matches = this.lookupInventory(reqItem.skuOrName);
      if (matches.length === 0) {
        return {
          ok: false,
          error: `SKU "${reqItem.skuOrName}" not found in inventory.`,
          policyFlags: [],
          needsHumanApproval: false,
          needsReadbackConfirmation: false,
          summaryForVoice: `I could not match ${reqItem.skuOrName} to an active SKU. Please confirm the product name.`,
        };
      }
      const inv = matches[0];
      if (params.type === 'DISPATCH_SALE' && qty > inv.stockQty) {
        policyFlags.push({
          code: 'LOW_STOCK',
          severity: 'blocking',
          message: `Requested ${qty} ${inv.unit} of ${inv.name}, but only ${inv.stockQty} ${inv.unit} available in ${inv.warehouseBin}.`,
        });
      }
      const lineTotal = Math.round(qty * inv.unitPriceInr);
      lineItems.push({
        sku: inv.sku,
        itemName: inv.name,
        quantity: qty,
        unit: inv.unit,
        unitPriceInr: inv.unitPriceInr,
        gstRatePct: inv.gstRatePct,
        lineTotalInr: lineTotal,
      });
    }

    const subtotalInr = lineItems.reduce((sum, i) => sum + i.lineTotalInr, 0);
    const gstInr = lineItems.reduce(
      (sum, i) => sum + Math.round((i.lineTotalInr * i.gstRatePct) / 100),
      0
    );
    const totalInr = subtotalInr + gstInr;
    const paymentMode = params.paymentMode || 'CREDIT_KHATA';

    // Policy check 1: Credit limit check
    if (params.type === 'DISPATCH_SALE' && paymentMode === 'CREDIT_KHATA') {
      const projectedOutstanding = party.outstandingInr + totalInr;
      if (projectedOutstanding > party.creditLimitInr) {
        const excess = projectedOutstanding - party.creditLimitInr;
        policyFlags.push({
          code: 'CREDIT_LIMIT_EXCEEDED',
          severity: 'blocking',
          message: `Order pushes ${party.name} balance to ₹${projectedOutstanding.toLocaleString('en-IN')}, exceeding ₹${party.creditLimitInr.toLocaleString('en-IN')} credit limit by ₹${excess.toLocaleString('en-IN')}.`,
        });
      }
    }

    // Policy check 2: High-value threshold (> ₹75,000)
    if (totalInr > 75000 && params.type === 'DISPATCH_SALE') {
      policyFlags.push({
        code: 'HIGH_VALUE_APPROVAL',
        severity: 'warning',
        message: `Total invoice value ₹${totalInr.toLocaleString('en-IN')} exceeds ₹75,000 supervisor sign-off threshold.`,
      });
    }

    // Policy check 3: Duplicate detection (same party + same primary SKU + same qty within 2 hours)
    const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
    const duplicateMatch = this.transactions.find(
      (t) =>
        t.partyId === party.id &&
        t.status !== 'REVERSED' &&
        t.status !== 'REJECTED' &&
        new Date(t.createdAt).getTime() >= twoHoursAgo &&
        t.items.some((ti) =>
          lineItems.some((li) => li.sku === ti.sku && li.quantity === ti.quantity)
        )
    );
    if (duplicateMatch) {
      policyFlags.push({
        code: 'DUPLICATE_DETECTED',
        severity: 'blocking',
        message: `Possible duplicate of ${duplicateMatch.voucherNo} logged earlier for ${party.name} with identical SKU and quantity.`,
      });
    }

    // Policy check 4: Low acoustic confidence
    if (typeof params.acousticConfidence === 'number' && params.acousticConfidence < 0.72) {
      policyFlags.push({
        code: 'LOW_ACOUSTIC_CONFIDENCE',
        severity: 'blocking',
        message: `Low field audio confidence (${Math.round(params.acousticConfidence * 100)}%) due to high ambient noise. Supervisor or spoken verification required.`,
      });
    }

    const requiresHitl = policyFlags.some(
      (f) => f.severity === 'blocking' || f.code === 'HIGH_VALUE_APPROVAL'
    );

    const id = `TXN-${this.txnCounter++}`;
    const voucherNo = `VOP-2026-0${this.voucherCounter++}`;
    const txn: ErpTransaction = {
      id,
      voucherNo,
      type: params.type,
      partyId: party.id,
      partyName: party.name,
      items: lineItems,
      subtotalInr,
      gstInr,
      totalInr,
      paymentMode,
      status: requiresHitl ? 'PENDING_HITL' : 'STAGED_READBACK',
      languageDetected: params.languageDetected || party.preferredLanguage,
      sourceTranscript: params.sourceTranscript || 'Voice instruction captured via Gemini Live',
      noiseProfile: params.noiseProfile || 'Field Audio',
      policyFlags,
      requiresHitl,
      hitlReason: requiresHitl ? policyFlags.map((f) => f.message).join(' | ') : undefined,
      createdAt: new Date().toISOString(),
      handlingSeconds: 26,
      estimatedAiCostInr: Number((0.88 + lineItems.length * 0.14).toFixed(2)),
    };

    this.transactions = [txn, ...this.transactions];

    const latencyMs = Math.max(18, Date.now() - start);
    this.addTrace({
      stage: requiresHitl ? 'HITL_GATE' : 'READBACK',
      title: requiresHitl
        ? `Exception flagged on ${voucherNo} — Escalated to Ops Manager`
        : `Staged ${voucherNo} for spoken read-back confirmation`,
      detail: requiresHitl
        ? `${party.name} · ₹${totalInr.toLocaleString('en-IN')} · ${policyFlags[0]?.message ?? 'Policy review required'}`
        : `${party.name} · ${lineItems.map((i) => `${i.quantity} ${i.unit} ${i.itemName}`).join(', ')} · Total ₹${totalInr.toLocaleString('en-IN')}`,
      toolName: 'check_policy_and_stage_transaction',
      latencyMs,
      status: requiresHitl ? 'blocked' : 'pending',
    });

    const itemsSummary = lineItems.map((i) => `${i.quantity} ${i.unit} of ${i.itemName}`).join(' and ');
    const summaryForVoice = requiresHitl
      ? `Hold on — I staged ${voucherNo} for ${party.name} (${itemsSummary}, total ₹${totalInr.toLocaleString('en-IN')}), but policy check flagged: ${policyFlags[0]?.message}. I have sent this to Operations Manager Priya Sharma for approval.`
      : `Ready to post ${voucherNo} for ${party.name}: ${itemsSummary}, total ₹${totalInr.toLocaleString('en-IN')} including GST on ${paymentMode.replace('_', ' ')}. Please confirm to commit to ERP.`;

    this.emit();
    return {
      ok: true,
      transaction: txn,
      policyFlags,
      needsHumanApproval: requiresHitl,
      needsReadbackConfirmation: !requiresHitl,
      summaryForVoice,
    };
  }

  commitTransaction(transactionId: string, confirmedBy = 'Voice Read-Back'): {
    ok: boolean;
    error?: string;
    transaction?: ErpTransaction;
  } {
    const start = Date.now();
    const txn = this.transactions.find(
      (t) => t.id === transactionId || t.voucherNo === transactionId
    );
    if (!txn) {
      return { ok: false, error: `Transaction ${transactionId} not found.` };
    }
    if (txn.status === 'COMMITTED') {
      return { ok: true, transaction: txn };
    }
    if (txn.status === 'PENDING_HITL' && !txn.hitlResolvedBy) {
      return {
        ok: false,
        error: `Transaction ${txn.voucherNo} requires Operations Manager approval before committing.`,
      };
    }
    if (txn.status === 'REJECTED' || txn.status === 'REVERSED') {
      return {
        ok: false,
        error: `Transaction ${txn.voucherNo} is already ${txn.status} and cannot be committed.`,
      };
    }

    // Apply stock & party ledger updates atomically
    for (const item of txn.items) {
      const inv = this.inventory.find((i) => i.sku === item.sku);
      if (inv) {
        if (txn.type === 'DISPATCH_SALE') {
          inv.stockQty = Math.max(0, inv.stockQty - item.quantity);
        } else if (txn.type === 'STOCK_RECEIPT' || txn.type === 'RETURN_ADJUSTMENT') {
          inv.stockQty += item.quantity;
        }
      }
    }

    const party = this.parties.find((p) => p.id === txn.partyId);
    if (party) {
      if (txn.type === 'DISPATCH_SALE' && txn.paymentMode === 'CREDIT_KHATA') {
        party.outstandingInr += txn.totalInr;
      } else if (txn.type === 'PAYMENT_RECEIPT' || txn.type === 'RETURN_ADJUSTMENT') {
        party.outstandingInr = Math.max(0, party.outstandingInr - txn.totalInr);
      }
    }

    txn.status = 'COMMITTED';
    txn.committedAt = new Date().toISOString();
    txn.dispatchTicketId = txn.type === 'DISPATCH_SALE' ? `DSP-${this.dispatchCounter++}` : undefined;

    const latencyMs = Math.max(16, Date.now() - start);
    this.addTrace({
      stage: 'ERP_COMMIT',
      title: `Committed ${txn.voucherNo} (${confirmedBy})`,
      detail: `${txn.partyName} · ₹${txn.totalInr.toLocaleString('en-IN')} posted to ERP ledger${txn.dispatchTicketId ? ` · Ticket ${txn.dispatchTicketId}` : ''}`,
      toolName: 'commit_transaction',
      latencyMs,
      status: 'completed',
    });

    this.emit();
    return { ok: true, transaction: txn };
  }

  resolveHitl(
    transactionId: string,
    decision: 'APPROVE' | 'REJECT',
    supervisorName = 'Priya Sharma (Ops Manager)',
    note = ''
  ): { ok: boolean; error?: string; transaction?: ErpTransaction } {
    const start = Date.now();
    const txn = this.transactions.find(
      (t) => t.id === transactionId || t.voucherNo === transactionId
    );
    if (!txn) {
      return { ok: false, error: `Transaction ${transactionId} not found.` };
    }
    if (txn.status !== 'PENDING_HITL') {
      return { ok: false, error: `Transaction ${txn.voucherNo} is not awaiting approval.` };
    }

    txn.hitlResolvedBy = supervisorName;
    txn.hitlDecisionNote =
      note.trim() ||
      (decision === 'APPROVE'
        ? 'Approved exception override by Operations Manager.'
        : 'Rejected per credit/inventory policy.');

    if (decision === 'REJECT') {
      txn.status = 'REJECTED';
      this.addTrace({
        stage: 'HITL_GATE',
        title: `Supervisor rejected ${txn.voucherNo}`,
        detail: `${supervisorName}: ${txn.hitlDecisionNote}`,
        latencyMs: Math.max(12, Date.now() - start),
        status: 'blocked',
      });
      this.emit();
      return { ok: true, transaction: txn };
    }

    // Approved -> commit immediately
    return this.commitTransaction(txn.id, `HITL Approved by ${supervisorName}`);
  }

  undoTransaction(transactionId?: string, reason = 'Operator spoken correction / undo'): {
    ok: boolean;
    error?: string;
    transaction?: ErpTransaction;
  } {
    const start = Date.now();
    const txn = transactionId
      ? this.transactions.find((t) => t.id === transactionId || t.voucherNo === transactionId)
      : this.transactions.find((t) => t.status === 'COMMITTED' || t.status === 'STAGED_READBACK');

    if (!txn) {
      return { ok: false, error: 'No recent active transaction found to undo.' };
    }
    if (txn.status === 'REVERSED') {
      return { ok: false, error: `Transaction ${txn.voucherNo} is already reversed.` };
    }

    if (txn.status === 'COMMITTED') {
      // Reverse inventory and ledger deltas
      for (const item of txn.items) {
        const inv = this.inventory.find((i) => i.sku === item.sku);
        if (inv) {
          if (txn.type === 'DISPATCH_SALE') {
            inv.stockQty += item.quantity;
          } else if (txn.type === 'STOCK_RECEIPT' || txn.type === 'RETURN_ADJUSTMENT') {
            inv.stockQty = Math.max(0, inv.stockQty - item.quantity);
          }
        }
      }
      const party = this.parties.find((p) => p.id === txn.partyId);
      if (party) {
        if (txn.type === 'DISPATCH_SALE' && txn.paymentMode === 'CREDIT_KHATA') {
          party.outstandingInr = Math.max(0, party.outstandingInr - txn.totalInr);
        } else if (txn.type === 'PAYMENT_RECEIPT' || txn.type === 'RETURN_ADJUSTMENT') {
          party.outstandingInr += txn.totalInr;
        }
      }
    }

    txn.status = 'REVERSED';
    this.addTrace({
      stage: 'UNDO',
      title: `Reversed ${txn.voucherNo} — Inventory & ledger restored`,
      detail: `${txn.partyName} · ₹${txn.totalInr.toLocaleString('en-IN')} · ${reason}`,
      toolName: 'undo_transaction',
      latencyMs: Math.max(15, Date.now() - start),
      status: 'warning',
    });

    this.emit();
    return { ok: true, transaction: txn };
  }

  getMetrics(): SessionMetrics {
    const committed = this.transactions.filter((t) => t.status === 'COMMITTED');
    const automated = committed.filter((t) => !t.requiresHitl);
    const hitlCount = this.transactions.filter((t) => t.requiresHitl).length;
    const exceptionsPrevented = this.transactions.reduce(
      (sum, t) => sum + t.policyFlags.length,
      0
    );
    const reversalsHandled = this.transactions.filter((t) => t.status === 'REVERSED').length;
    const avgResponseLatencyMs =
      this.responseLatenciesMs.length > 0
        ? Math.round(
            this.responseLatenciesMs.reduce((a, b) => a + b, 0) /
              this.responseLatenciesMs.length
          )
        : 0;
    const avgToolLatencyMs =
      this.toolLatenciesMs.length > 0
        ? Math.round(
            this.toolLatenciesMs.reduce((a, b) => a + b, 0) / this.toolLatenciesMs.length
          )
        : 0;
    const avgHandlingSeconds =
      committed.length > 0
        ? Math.round(
            committed.reduce((sum, t) => sum + t.handlingSeconds, 0) / committed.length
          )
        : 28;
    const totalValueProcessedInr = committed.reduce((sum, t) => sum + t.totalInr, 0);
    const totalAiCostInr = Number(
      this.transactions.reduce((sum, t) => sum + t.estimatedAiCostInr, 0).toFixed(2)
    );
    const languagesUsed = Array.from(
      new Set(this.transactions.map((t) => t.languageDetected).filter(Boolean))
    );

    return {
      completedTransactions: committed.length,
      automatedTransactions: automated.length,
      hitlEscalations: hitlCount,
      exceptionsPrevented,
      reversalsHandled,
      avgResponseLatencyMs,
      avgToolLatencyMs,
      avgHandlingSeconds,
      totalValueProcessedInr,
      totalAiCostInr,
      languagesUsed,
    };
  }

  getSnapshot(): ErpSnapshot {
    return {
      inventory: this.inventory.map((i) => ({ ...i })),
      parties: this.parties.map((p) => ({ ...p })),
      transactions: this.transactions.map((t) => ({ ...t, items: [...t.items], policyFlags: [...t.policyFlags] })),
      trace: [...this.trace],
      metrics: this.getMetrics(),
    };
  }
}

export const erpStore = new ErpStore();
