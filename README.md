# Mesh402 — Global 3D Asset Marketplace Powered by Stellar x402

> **Sell 3D `.glb` models globally. Keep 97% in ~5 seconds. Built for both human creators and autonomous AI agents.**

Built for **Stellar Hacks: Full Orbit (The 2026 Year in Review Hackathon)**.

---

## What It Does & Who It Is For

### The Problem
Independent 3D artists in emerging markets (e.g. Depok / Bandung, Indonesia; Lagos; Buenos Aires) lose **25%–40%+** of every international sale to traditional 3D marketplace cuts (10%–60%), credit card fees, PayPal cross-border charges (4.4% + $0.30 + ~3.5% FX markup), and 7–14 day payout holds. Micropayments ($0.05–$1.00 low-poly props) are economically impossible, and **autonomous AI agents** cannot create accounts or enter credit cards to buy 3D assets.

### The Solution: Mesh402
**Mesh402** is a pure 3D `.glb` asset marketplace that replaces accounts, API keys, and legacy payment gateways with **Stellar `x402` (HTTP 402 Payment Required)** micropayments:

- **For 3D Creators:** Upload any `.glb` file, attach your Stellar payout address (`G...`), and receive instant on-chain payouts in **~5 seconds** with `< $0.00001` network fees — keeping **97%** of every sale.
- **For Human Buyers:** Orbit and inspect PBR `.glb` models in a full-bleed **Three.js 3D Studio Stage** with a floating dark inspector, then unlock and download commercial `.glb` files in one click without signing up.
- **For Autonomous AI Agents:** Every download endpoint (`GET /api/assets/:id/download`) speaks native **`x402` v2 (`@x402/express` + `@x402/stellar`)** with fee-sponsored Soroban authorization entries and client-side **`SpendControls`** budget caps.

---

## Stellar On-Chain Verification (Testnet)

- **Network:** `stellar:testnet` (Protocol 30 / Soroban)
- **Native XLM SAC Contract ID (Testnet):** `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`
- **USDC SAC Contract ID (Testnet, optional via `PAYMENT_ASSET=USDC`):** `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`
- **Verified Live `x402` Settlement Transaction Hashes:**
  - Human Demo Checkout (`Bauhaus Cantilever Chair`): [`a3c621273b0b88aa5d7fa0e74769a3196330de1e7768e9180b3bd5b4e522fb4a`](https://stellar.expert/explorer/testnet/tx/a3c621273b0b88aa5d7fa0e74769a3196330de1e7768e9180b3bd5b4e522fb4a)
  - Autonomous AI Agent CLI (`Orbital Relay Satellite`): [`d43f74d503b068b260de406a5a3264aedde95bb511be594fd2f68daedac152d6`](https://stellar.expert/explorer/testnet/tx/d43f74d503b068b260de406a5a3264aedde95bb511be594fd2f68daedac152d6)
- Every purchase made in the UI or via `npm run agent` settles a fresh, real Soroban transaction on Stellar Testnet and surfaces a direct **Stellar Expert** verification link.

---

## Architecture

```text
[React + Three.js Studio Stage + Floating Dark Inspector]
        │
        ├── Free 3D Preview:      GET  /api/assets/:id/preview (.glb)
        ├── Creator Publishing:   POST /api/assets (multipart .glb + Stellar G... address)
        └── x402 Paid Download:   GET  /api/assets/:id/download
                                       │
                                       ▼
                     [@x402/express + @x402/stellar v2]
                     1. Unpaid request -> HTTP 402 + PAYMENT-REQUIRED header
                     2. Client/AI Agent signs SEP-43 Soroban Auth Entry (@x402/fetch)
                     3. Self-hosted or External Facilitator sponsors fee & settles on Stellar
                     4. HTTP 200 OK + PAYMENT-RESPONSE (real Tx Hash) + binary .glb
```

---

## Quick Start (Single Command After Wallet Setup)

### Prerequisites
- **Node.js 22.12+** (tested on Node 24) and **npm**

### 1. Install Dependencies
```bash
npm install
```

### 2. Generate & Fund Stellar Testnet Wallets (Automatic via Friendbot)
This creates a local `.env` file (ignored by git) with funded Creator, Buyer/AI Agent, and Facilitator Testnet wallets plus USDC trustlines:
```bash
npm run setup:wallets
```

### 3. Run the Full App (Single Start Command)
```bash
npm run dev
```
- **Web App (Studio Stage + Floating Inspector):** http://localhost:5173
- **x402 API Server:** http://localhost:3001

*(Production build: `npm run build && npm start` serves both API and UI from http://localhost:3001.)*

---

## Testing the Autonomous AI Agent (CLI)

With `npm run dev` running in one terminal, run the standalone AI Agent script in another terminal to watch it discover a 3D asset, enforce `@x402/core` `SpendControls`, settle on Stellar Testnet, and save the `.glb` to `downloads/`:

```bash
npm run agent -- --query "satellite" --max-budget 0.25
```

Or probe the raw `HTTP 402` challenge with `curl`:
```bash
curl -i http://localhost:3001/api/assets/orbital-relay-satellite/download
```

---

## Environment Variables (`.env.example`)

Never commit `.env` or secret keys. Copy `.env.example` or run `npm run setup:wallets`:

| Variable | Description |
| :--- | :--- |
| `PORT` | Backend server port (default `3001`) |
| `STELLAR_NETWORK` | `stellar:testnet` or `stellar:pubnet` |
| `PAYMENT_ASSET` | `XLM` (zero-friction Testnet SAC via Friendbot) or `USDC` (requires Circle Testnet USDC faucet) |
| `FACILITATOR_URL` | Leave blank to use the built-in self-hosted `@x402/stellar` facilitator, or set `https://channels.openzeppelin.com/x402` |
| `CREATOR_PUBLIC_KEY` | Default creator Stellar `G...` payout address |
| `BUYER_PUBLIC_KEY` / `BUYER_SECRET_KEY` | Testnet demo buyer & AI Agent wallet |
| `FACILITATOR_PUBLIC_KEY` / `FACILITATOR_SECRET_KEY` | Fee-sponsoring facilitator wallet for built-in mode |

---

## Business Model & Production Roadmap

1. **Instant 3% Platform Fee (97% to Creator via Soroban Splitter):** Zero credit-card overhead on Stellar allows a 3% flat fee — 10x cheaper than Web2 marketplaces while keeping high unit margins. *(On Testnet, the `exact` x402 scheme settles 100% directly to the creator's `payTo` wallet; Mainnet routes through a Soroban Splitter contract for atomic 97% / 3% distribution.)*
2. **Mainnet USDC Settlement:** Switch `STELLAR_NETWORK=stellar:pubnet` and `PAYMENT_ASSET=USDC` to accept native Stellar USDC (`CCW67T...MI75`) via OpenZeppelin's x402 Relayer.
3. **Invisible Local Currency Top-Up (SEP-24 Stellar Anchors + Passkey Smart Accounts):** Non-crypto buyers top up using their local currency (IDR via VA/QRIS, USD via Apple Pay/card, EUR via SEPA) through licensed Stellar Anchors / On-Ramp partners. Conversion to Stellar USDC happens automatically behind the scenes inside a Passkey Smart Account, and creators withdraw directly to local bank accounts via licensed Off-Ramp rails.
4. **AI Agent API Economy & Blender/Unity Plugins:** Monetize automated 3D mesh inspection, bulk scene-asset discovery per HTTP call via `x402`, and native one-click Blender/Unity add-ons.
