import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import * as StellarSdk from "@stellar/stellar-sdk";
import { x402Client } from "@x402/core/client";
import { wrapFetchWithPayment } from "@x402/fetch";
import { createEd25519Signer, STELLAR_TESTNET_CAIP2 } from "@x402/stellar";
import { ExactStellarScheme } from "@x402/stellar/exact/client";

const API_BASE = process.env.API_BASE || "http://localhost:3001";
const NETWORK = STELLAR_TESTNET_CAIP2;
const XLM_PER_USD = 10;

function parseArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

async function main() {
  const query = parseArg("--query", "satellite");
  const maxBudgetUsd = Number(parseArg("--max-budget", "0.25"));
  const buyerSecret = process.env.BUYER_SECRET_KEY;

  if (!buyerSecret) {
    throw new Error("Missing BUYER_SECRET_KEY in .env. Run `npm run setup:wallets` first.");
  }

  console.log(`\n🤖 Mesh402 Autonomous AI Agent`);
  console.log(`   Goal       : Search "${query}" & purchase autonomously via Stellar x402`);
  console.log(`   Spend Cap  : $${maxBudgetUsd.toFixed(2)} USD\n`);

  // 1. Discover matching 3D asset from public catalog
  const catalogRes = await fetch(`${API_BASE}/api/assets?q=${encodeURIComponent(query)}`);
  if (!catalogRes.ok) {
    throw new Error(`Could not reach Mesh402 API at ${API_BASE}. Is \`npm run dev\` running?`);
  }
  const catalog = (await catalogRes.json()) as { assets: any[] };
  if (!catalog.assets.length) {
    console.log(`No 3D assets matched "${query}".`);
    return;
  }

  const target = catalog.assets[0];
  console.log(`1) Found asset: "${target.title}" by ${target.creatorName} (${target.creatorLocation})`);
  console.log(`   Price      : $${target.priceUsd.toFixed(2)} | Endpoint: ${target.x402DownloadEndpoint}`);

  if (target.priceUsd > maxBudgetUsd) {
    console.log(`⛔ Aborted by agent policy: price $${target.priceUsd} exceeds cap $${maxBudgetUsd}.`);
    return;
  }

  // 2. Configure x402Client with Stellar Ed25519 signer + SpendControls
  const xlmSac = StellarSdk.Asset.native().contractId(StellarSdk.Networks.TESTNET);
  const maxAtomic = BigInt(Math.floor(maxBudgetUsd * XLM_PER_USD * 1e7)).toString();

  const signer = createEd25519Signer(buyerSecret, NETWORK);
  const client = new x402Client()
    .register("stellar:*", new ExactStellarScheme(signer))
    .setSpendControls({
      maxAmountPerPayment: `$${maxBudgetUsd.toFixed(2)}`,
      allowedAssets: [{ network: NETWORK, asset: xlmSac, maxAmountPerPayment: maxAtomic }],
    });

  const paidFetch = wrapFetchWithPayment(fetch, client);

  // 3. Call x402-protected download endpoint (auto-handles HTTP 402 -> Stellar Testnet settlement!)
  console.log(`\n2) Requesting ${API_BASE}${target.x402DownloadEndpoint} ...`);
  const res = await paidFetch(`${API_BASE}${target.x402DownloadEndpoint}`);

  if (!res.ok) {
    throw new Error(`x402 purchase failed (${res.status}): ${await res.text()}`);
  }

  const paymentHeader = res.headers.get("payment-response");
  const settlement = paymentHeader
    ? JSON.parse(Buffer.from(paymentHeader, "base64").toString("utf8"))
    : {};

  const glbBytes = Buffer.from(await res.arrayBuffer());
  const outDir = path.resolve(process.cwd(), "downloads");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, target.filename);
  fs.writeFileSync(outPath, glbBytes);

  console.log(`\n✅ Purchase Settled On-Chain & GLB Downloaded!`);
  console.log(`   Saved File   : ${outPath} (${(glbBytes.byteLength / 1024).toFixed(1)} KB)`);
  console.log(`   Tx Hash      : ${settlement.transaction}`);
  console.log(`   StellarExpert: https://stellar.expert/explorer/testnet/tx/${settlement.transaction}\n`);
}

main().catch((err) => {
  console.error("Agent error:", err);
  process.exit(1);
});
