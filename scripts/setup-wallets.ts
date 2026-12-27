import fs from "node:fs";
import path from "node:path";
import * as StellarSdk from "@stellar/stellar-sdk";

const HORIZON_TESTNET = "https://horizon-testnet.stellar.org";
const FRIENDBOT_URL = "https://friendbot.stellar.org";

async function fundWithFriendbot(publicKey: string, label: string) {
  console.log(`Funding ${label} (${publicKey}) via Stellar Friendbot...`);
  const res = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Friendbot failed for ${label}: ${res.status} ${body}`);
  }
  console.log(`✓ ${label} funded with 10,000 XLM on Stellar Testnet`);
}

async function addUsdcTrustline(secretKey: string, label: string) {
  const server = new StellarSdk.Horizon.Server(HORIZON_TESTNET);
  const keypair = StellarSdk.Keypair.fromSecret(secretKey);
  const account = await server.loadAccount(keypair.publicKey());

  const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
  const usdcAsset = new StellarSdk.Asset("USDC", USDC_ISSUER);

  const tx = new StellarSdk.TransactionBuilder(account, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: StellarSdk.Networks.TESTNET,
  })
    .addOperation(StellarSdk.Operation.changeTrust({ asset: usdcAsset }))
    .setTimeout(30)
    .build();

  tx.sign(keypair);
  const result = await server.submitTransaction(tx);
  console.log(`✓ ${label} USDC trustline established (tx: ${result.hash})`);
}

async function main() {
  const envPath = path.resolve(process.cwd(), ".env");
  const force = process.argv.includes("--force");
  if (fs.existsSync(envPath) && !force) {
    const existing = fs.readFileSync(envPath, "utf8");
    if (
      existing.includes("CREATOR_PUBLIC_KEY=G") &&
      existing.includes("BUYER_SECRET_KEY=S") &&
      existing.includes("FACILITATOR_SECRET_KEY=S")
    ) {
      console.log("Wallets already configured in .env! Pass --force to regenerate.");
      return;
    }
  }

  const creator = StellarSdk.Keypair.random();
  const buyer = StellarSdk.Keypair.random();
  const facilitator = StellarSdk.Keypair.random();

  await fundWithFriendbot(creator.publicKey(), "Creator Wallet");
  await fundWithFriendbot(buyer.publicKey(), "Demo Buyer / AI Agent Wallet");
  await fundWithFriendbot(facilitator.publicKey(), "x402 Facilitator / Sponsor Wallet");

  await addUsdcTrustline(creator.secret(), "Creator Wallet");
  await addUsdcTrustline(buyer.secret(), "Demo Buyer / AI Agent Wallet");

  const envContent = [
    "PORT=3001",
    "STELLAR_NETWORK=stellar:testnet",
    "# Payment asset on Testnet: XLM (works out-of-the-box with Friendbot SAC) or USDC (requires Testnet USDC from faucet.circle.com)",
    "PAYMENT_ASSET=XLM",
    "# Optional external facilitator URL (leave blank to use built-in self-hosted @x402/stellar facilitator)",
    "FACILITATOR_URL=",
    `CREATOR_PUBLIC_KEY=${creator.publicKey()}`,
    `CREATOR_SECRET_KEY=${creator.secret()}`,
    `BUYER_PUBLIC_KEY=${buyer.publicKey()}`,
    `BUYER_SECRET_KEY=${buyer.secret()}`,
    `FACILITATOR_PUBLIC_KEY=${facilitator.publicKey()}`,
    `FACILITATOR_SECRET_KEY=${facilitator.secret()}`,
    "",
  ].join("\n");

  fs.writeFileSync(envPath, envContent, "utf8");

  console.log("\n========================================================");
  console.log("✓ Stellar Testnet wallets saved to .env!");
  console.log(`Creator Public Key     : ${creator.publicKey()}`);
  console.log(`Buyer Public Key       : ${buyer.publicKey()}`);
  console.log(`Facilitator Public Key : ${facilitator.publicKey()}`);
  console.log("========================================================");
}

main().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
