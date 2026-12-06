# VaniOps — Voice-First Agentic Operations Copilot

VaniOps is a real-time, voice-first agentic operations copilot designed for Indian MSME and enterprise field teams (warehouses, mandi dispatch bays, textile mills, and pharma distributors). It converts noisy, regional, code-switched speech—such as Hinglish, Tanglish, Marathi-English, Gujarati-English, and Bengali-English—into verified ERP, GST ledger, inventory, and dispatch transactions using the **Gemini Live API** (`gemini-4-live`) and server-side multi-step tool orchestration.

---

## Core Capabilities

- **Native Real-Time Voice (Gemini Live API)**: Full-duplex 16 kHz PCM microphone capture and gapless 24 kHz PCM audio playback over WebSockets (`/api/live`), supporting natural turn-taking, mid-sentence interruptions (barge-in audio queue flush), and spoken corrections.
- **Vernacular & Code-Switched Fluency**: Interprets Indic trade vocabulary (`bori`, `dabba`, `katta`, `thuni`, `peti`, `udhaar khata`, `maal bhejo`, `dispatch pannunga`) and maps local aliases directly to warehouse SKUs and party accounts.
- **Multi-Step Tool Orchestration**: Executes real backend ERP lookups, stock validation, credit-limit checks, duplicate detection, staged read-back verification, atomic commits, and instant rollbacks.
- **Transaction Safety & Human-in-the-Loop (HITL)**:
  - **Spoken Read-Back Gate**: Stages valid transactions and reads back party, item quantities, and GST-inclusive totals before committing.
  - **Automated Policy Guards**: Flags insufficient stock, credit-limit breaches, duplicate orders within a 2-hour window, and high-value credit dispatches over ₹75,000.
  - **Supervisor Escalation**: Pauses out-of-policy entries in the Verification & Approval Gate for Operations Manager approval or rejection. When resolved during a live voice session, the supervisor's decision is pushed back into the active Gemini Live session so the agent announces the outcome by voice.
  - **One-Click & Spoken Undo**: Atomically reverses committed vouchers, restoring inventory quantities and party khata balances.
- **Acoustic Field Resilience**: Includes a Web Audio API ambient noise simulator (`Quiet Depot`, `Warehouse Forklift`, `Mandi Auction Floor`, `Loading Bay Diesel`) that can mix realistic field noise into the live 16 kHz stream alongside an active dB SPL / SNR readout and waveform meter.
- **Workflow Visibility & Latency Telemetry**: Displays a live chronological Agent Action Trace recording intent parsing, tool calls, policy guards, HITL gates, ERP commits, and measured response/tool latencies in milliseconds.
- **Transparent Unit Economics & ROI Modeler**: Tracks live session metrics and provides an interactive Indian MSME scale calculator detailing direct per-transaction AI infrastructure costs vs. manual back-office entry and rework costs.
- **Multi-Channel Content Transformation**: Converts live ERP transactions into WhatsApp Regional Dispatch Slips, GST & Tally Ledger Memos, Executive Shift Briefs, and Policy Exception Audits across multiple Indic languages and registers via `gemini-4-hydrogen`.

---

## Architecture Overview

```
Browser (React 19 + Vite + Tailwind CSS v4)
 ├── Live Audio Engine (16 kHz PCM mic capture + noise mixer + 24 kHz gapless player)
 ├── WebSocket Client (/api/live)  <───────────────────────────────────────┐
 └── REST Client (/api/erp/*, /api/agent/turn, /api/transform)             │
                                                                           ▼
Express Server (server.ts, Port 3000)
 ├── WebSocket Bridge (/api/live) ──► Gemini Live API (gemini-4-live, v1beta)
 ├── ADK Agent Turn API (/api/agent/turn) ──► Gemini API (gemini-4-hydrogen + tools)
 ├── Channel Transformer (/api/transform) ──► Gemini API (gemini-4-hydrogen)
 └── Stateful ERP Engine (server/erpStore.ts)
      ├── Warehouse Inventory & Vernacular SKU Alias Map
      ├── Party Khata Accounts & Credit Limit Guardrails
      ├── Voucher Ledger (Staged / Pending HITL / Committed / Rejected / Reversed)
      └── Chronological Agent Trace & Measured Latency Metrics
```

---

## Project Structure

```text
├── server.ts                         # Express HTTP server, Vite middleware, REST APIs, and /api/live WebSocket bridge
├── server/
│   ├── erpStore.ts                   # Stateful ERP inventory, party khata, policy engine, HITL queue, and metrics store
│   └── geminiClient.ts               # Server-side @google/genai clients (ai & v1beta liveAi), tool declarations, and transformer
├── src/
│   ├── App.tsx                       # Main SaaS workspace shell, live WebSocket lifecycle, and audio streaming state
│   ├── main.tsx                      # React root entry point
│   ├── index.css                     # Tailwind CSS v4 theme typography tokens and motion accessibility defaults
│   ├── types/
│   │   └── vaniops.ts                # Shared TypeScript interfaces for ERP, traces, transcripts, and ROI metrics
│   ├── utils/
│   │   └── audioEngine.ts            # PCM16 encode/decode, gapless 24 kHz LiveAudioPlayer, and field noise generator
│   ├── data/
│   │   └── scenarios.ts              # Regional code-switched demo scenarios and acoustic noise profiles
│   └── components/
│       ├── LiveConsoleView.tsx       # Live voice channel, acoustic simulator, transcript, HITL gate, and action trace
│       ├── ErpLedgerView.tsx         # Searchable voucher ledger, live inventory table, and party credit utilization
│       ├── RoiEconomicsView.tsx      # Live session impact strip, MSME ROI modeler, and language coverage matrix
│       └── ChannelOutputsView.tsx    # Multi-audience and multi-language content transformation console
├── index.html                        # HTML entry with Plus Jakarta Sans, DM Sans, and JetBrains Mono fonts
├── metadata.json                     # App metadata, microphone permission, and server-side Gemini capability flag
├── package.json                      # Scripts and dependencies
└── .env.example                      # Environment variable template
```

---

## Backend API & Agent Tools

### Gemini Agent Function Declarations (`server/geminiClient.ts`)

| Tool Name | Purpose |
| :--- | :--- |
| `lookup_inventory` | Searches live stock by SKU, name, or vernacular alias (`basmati`, `bori`, `tel`, `thuni`, `katta`, `haldi`, `paracetamol`). |
| `lookup_party_ledger` | Retrieves customer GSTIN, credit limit, current outstanding balance, available credit, and recent vouchers. |
| `check_policy_and_stage_transaction` | Evaluates stock sufficiency, credit limit limits, 2-hour duplicate detection, and the ₹75,000 high-value threshold, then stages for read-back or HITL approval. |
| `commit_transaction` | Atomically updates warehouse stock, posts to party khata, and generates a dispatch ticket after read-back confirmation. |
| `undo_transaction` | Reverses a committed or staged voucher and restores inventory and party balance. |

### REST & WebSocket Endpoints (`server.ts`)

| Endpoint | Method / Protocol | Description |
| :--- | :--- | :--- |
| `/api/live` | `WebSocket` | Real-time bidirectional audio, transcription, interruption, and tool-execution bridge to `gemini-4-live`. |
| `/api/agent/turn` | `POST` | Runs a multi-step tool-calling turn via `gemini-4-hydrogen` for typed or scripted scenario testing without a microphone. |
| `/api/erp/state` | `GET` | Returns the full live ERP snapshot (inventory, parties, transactions, agent trace, and metrics). |
| `/api/erp/transactions/:id/commit` | `POST` | Commits a staged read-back transaction to the ERP ledger. |
| `/api/erp/transactions/:id/undo` | `POST` | Reverses an active transaction and restores stock and ledger balances. |
| `/api/erp/approvals/:id/resolve` | `POST` | Resolves a `PENDING_HITL` transaction (`APPROVE` or `REJECT`) and broadcasts the supervisor decision to active live voice sessions. |
| `/api/erp/reset` | `POST` | Resets ERP data, ledger vouchers, and workflow trace to the initial shift baseline. |
| `/api/transform` | `POST` | Transforms live ERP transactions into audience- and language-specific channel outputs. |

---

## Built-In Field Demo Scenarios

Inside **Live Console**, you can either speak directly via microphone or run four built-in regional workflows:

1. **Hinglish Dispatch + Mid-Sentence Correction**: Changes quantity mid-utterance (*50 bori → 20 bori Basmati + 5 dabba Mustard Oil*) for Ramesh Traders (Jaipur), triggers spoken read-back, and commits on confirmation.
2. **Tanglish Credit Limit Exception (HITL)**: Requests 160 meters of Cotton Fabric on credit for Sri Murugan Textiles (Coimbatore), triggering a `CREDIT_LIMIT_EXCEEDED` escalation to Operations Manager Priya Sharma.
3. **Duplicate Order Detection (Gujarati-English)**: Re-submits an order matching recent voucher `VOP-2026-0841` for Patel Agro Distributors (Surat), triggering a blocking `DUPLICATE_DETECTED` guard.
4. **Spoken Undo & Ledger Reversal (Hinglish)**: Cancels the latest active transaction and restores inventory and party khata balances.

---

## Getting Started

### Prerequisites

- Node.js 22+
- A valid `GEMINI_API_KEY` configured in your environment (see `.env.example`)

### Setup & Local Development

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and set `GEMINI_API_KEY`:
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   ```
   *(Never expose `GEMINI_API_KEY` in client-side code; all `@google/genai` SDK calls execute exclusively on the Express server.)*

3. **Run the development server** (Express + WebSocket bridge + Vite middleware on port `3000`):
   ```bash
   npm run dev
   ```

4. **Type-check and build for production**:
   ```bash
   npm run lint
   npm run build
   ```

5. **Run the production server**:
   ```bash
   NODE_ENV=production npm start
   ```

---

## License

Apache-2.0
