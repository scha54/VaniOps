export type TransactionType = 'DISPATCH_SALE' | 'STOCK_RECEIPT' | 'PAYMENT_RECEIPT' | 'RETURN_ADJUSTMENT';

export type TransactionStatus =
  | 'STAGED_READBACK'
  | 'PENDING_HITL'
  | 'COMMITTED'
  | 'REJECTED'
  | 'REVERSED';

export interface InventoryItem {
  sku: string;
  name: string;
  localAliases: string[];
  unit: string;
  stockQty: number;
  reorderPoint: number;
  unitPriceInr: number;
  gstRatePct: number;
  hsnCode: string;
  warehouseBin: string;
}

export interface PartyAccount {
  id: string;
  name: string;
  city: string;
  gstin: string;
  creditLimitInr: number;
  outstandingInr: number;
  preferredLanguage: string;
  phone: string;
}

export interface TransactionLineItem {
  sku: string;
  itemName: string;
  quantity: number;
  unit: string;
  unitPriceInr: number;
  gstRatePct: number;
  lineTotalInr: number;
}

export interface PolicyFlag {
  code: 'CREDIT_LIMIT_EXCEEDED' | 'LOW_STOCK' | 'DUPLICATE_DETECTED' | 'HIGH_VALUE_APPROVAL' | 'LOW_ACOUSTIC_CONFIDENCE';
  severity: 'warning' | 'blocking';
  message: string;
}

export interface ErpTransaction {
  id: string;
  voucherNo: string;
  type: TransactionType;
  partyId: string;
  partyName: string;
  items: TransactionLineItem[];
  subtotalInr: number;
  gstInr: number;
  totalInr: number;
  paymentMode: 'CREDIT_KHATA' | 'UPI' | 'NEFT' | 'CASH';
  status: TransactionStatus;
  languageDetected: string;
  sourceTranscript: string;
  noiseProfile: string;
  policyFlags: PolicyFlag[];
  requiresHitl: boolean;
  hitlReason?: string;
  hitlResolvedBy?: string;
  hitlDecisionNote?: string;
  dispatchTicketId?: string;
  createdAt: string;
  committedAt?: string;
  handlingSeconds: number;
  estimatedAiCostInr: number;
}

export interface AgentTraceStep {
  id: string;
  timestamp: string;
  stage: 'ASR_INTENT' | 'TOOL_CALL' | 'POLICY_GUARD' | 'HITL_GATE' | 'READBACK' | 'ERP_COMMIT' | 'UNDO';
  title: string;
  detail: string;
  toolName?: string;
  latencyMs: number;
  status: 'completed' | 'warning' | 'blocked' | 'pending';
}

export interface TranscriptEntry {
  id: string;
  speaker: 'operator' | 'agent' | 'supervisor' | 'system';
  text: string;
  languageTag?: string;
  timestamp: string;
  interrupted?: boolean;
  latencyMs?: number;
}

export interface SessionMetrics {
  completedTransactions: number;
  automatedTransactions: number;
  hitlEscalations: number;
  exceptionsPrevented: number;
  reversalsHandled: number;
  avgResponseLatencyMs: number;
  avgToolLatencyMs: number;
  avgHandlingSeconds: number;
  totalValueProcessedInr: number;
  totalAiCostInr: number;
  languagesUsed: string[];
}

export interface ErpSnapshot {
  inventory: InventoryItem[];
  parties: PartyAccount[];
  transactions: ErpTransaction[];
  trace: AgentTraceStep[];
  metrics: SessionMetrics;
}

export type NoiseProfileId = 'quiet' | 'warehouse_forklift' | 'mandi_crowd' | 'loading_bay';

export type ChannelFormat = 'whatsapp_regional' | 'accountant_gst_memo' | 'executive_brief' | 'exception_audit';
