import * as StellarSdk from "@stellar/stellar-sdk";
import { x402Facilitator } from "@x402/core/facilitator";
import {
  HTTPFacilitatorClient,
  type FacilitatorClient,
  type HTTPRequestContext,
} from "@x402/core/server";
import type { SupportedResponse } from "@x402/core/types";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { x402Client } from "@x402/core/client";
import { wrapFetchWithPayment } from "@x402/fetch";
import {
  createEd25519Signer,
  convertToTokenAmount,
  STELLAR_TESTNET_CAIP2,
  STELLAR_PUBNET_CAIP2,
  USDC_TESTNET_ADDRESS,
  USDC_PUBNET_ADDRESS,
} from "@x402/stellar";
import { ExactStellarScheme as ExactStellarServerScheme } from "@x402/stellar/exact/server";
import { ExactStellarScheme as ExactStellarClientScheme } from "@x402/stellar/exact/client";
import { ExactStellarScheme as ExactStellarFacilitatorScheme } from "@x402/stellar/exact/facilitator";
import { getAssetById } from "./store.js";

export interface X402RuntimeConfig {
  network: typeof STELLAR_TESTNET_CAIP2 | typeof STELLAR_PUBNET_CAIP2;
  paymentAsset: "XLM" | "USDC";
  assetContractId: string;
  xlmPerUsd: number;
  facilitatorMode: "self-hosted" | "external";
  facilitatorUrl?: string;
  facilitatorPublicKey?: string;
  creatorPublicKey: string;
  buyerPublicKey: string;
  buyerSecretKey: string;
}

export function getRuntimeConfig(): X402RuntimeConfig {
  const isPubnet = process.env.STELLAR_NETWORK === STELLAR_PUBNET_CAIP2;
  const network = isPubnet ? STELLAR_PUBNET_CAIP2 : STELLAR_TESTNET_CAIP2;
  const paymentAsset =
    process.env.PAYMENT_ASSET?.toUpperCase() === "USDC" ? "USDC" : "XLM";

  const xlmSac = StellarSdk.Asset.native().contractId(
    isPubnet ? StellarSdk.Networks.PUBLIC : StellarSdk.Networks.TESTNET
  );
  const usdcSac = isPubnet ? USDC_PUBNET_ADDRESS : USDC_TESTNET_ADDRESS;

  const facilitatorUrl = process.env.FACILITATOR_URL?.trim() || "";
  const facilitatorMode = facilitatorUrl ? "external" : "self-hosted";

  return {
    network,
    paymentAsset,
    assetContractId: paymentAsset === "USDC" ? usdcSac : xlmSac,
    xlmPerUsd: 10, // Demo display conversion: $1.00 = 10 XLM on Testnet ($0.05 = 0.5 XLM)
    facilitatorMode,
    facilitatorUrl: facilitatorUrl || undefined,
    facilitatorPublicKey: process.env.FACILITATOR_PUBLIC_KEY,
    creatorPublicKey: process.env.CREATOR_PUBLIC_KEY || "",
    buyerPublicKey: process.env.BUYER_PUBLIC_KEY || "",
    buyerSecretKey: process.env.BUYER_SECRET_KEY || "",
  };
}

export function createX402DownloadMiddleware(config: X402RuntimeConfig) {
  let facilitatorClient: FacilitatorClient;

  if (config.facilitatorMode === "external" && config.facilitatorUrl) {
    facilitatorClient = new HTTPFacilitatorClient({
      url: config.facilitatorUrl,
    });
  } else {
    const facilitatorSecret = process.env.FACILITATOR_SECRET_KEY;
    if (!facilitatorSecret) {
      console.warn(
        "[Mesh402] Missing FACILITATOR_SECRET_KEY env var. x402 settlement routes will return 503 until configured."
      );
      return ((req: any, res: any, next: any) => {
        if (/\/api\/assets\/[^/]+\/download/.test(req.path || "")) {
          res.status(503).json({
            error:
              "Server missing FACILITATOR_SECRET_KEY environment variable. Add Stellar Testnet keys in Environment Variables.",
          });
          return;
        }
        next();
      }) as ReturnType<typeof paymentMiddlewareFromConfig>;
    }
    const facilitatorSigner = createEd25519Signer(
      facilitatorSecret,
      config.network
    );
    const facilitator = new x402Facilitator().register(
      config.network,
      new ExactStellarFacilitatorScheme([facilitatorSigner], {
        areFeesSponsored: true,
      })
    );

    facilitatorClient = {
      verify: (payload, reqs) => facilitator.verify(payload, reqs),
      settle: (payload, reqs) => facilitator.settle(payload, reqs),
      getSupported: async () =>
        facilitator.getSupported() as unknown as SupportedResponse,
    };
  }

  const serverScheme = new ExactStellarServerScheme();

  if (config.paymentAsset === "XLM") {
    serverScheme.registerMoneyParser(async (amount: string | number) => {
      const usd = Number(amount);
      const xlmAmount = (usd * config.xlmPerUsd).toFixed(7);
      return {
        amount: convertToTokenAmount(xlmAmount, 7),
        asset: config.assetContractId,
        extra: {
          symbol: "XLM",
          displayUsd: `$${usd.toFixed(2)}`,
        },
      };
    });
  }

  const extractAssetId = (ctx: HTTPRequestContext): string | undefined => {
    const match = ctx.path.match(/\/api\/assets\/([^/]+)\/download/);
    return match?.[1];
  };

  return paymentMiddlewareFromConfig(
    {
      "GET /api/assets/[id]/download": {
        accepts: {
          scheme: "exact",
          network: config.network,
          price: (ctx: HTTPRequestContext) => {
            const id = extractAssetId(ctx);
            const asset = id ? getAssetById(id) : undefined;
            const usd = asset ? asset.priceUsd : 0.05;
            return `$${usd.toFixed(2)}`;
          },
          payTo: (ctx: HTTPRequestContext) => {
            const id = extractAssetId(ctx);
            const asset = id ? getAssetById(id) : undefined;
            return asset?.creatorAddress || config.creatorPublicKey;
          },
        },
        description: "Mesh402 3D GLB Asset Commercial Download via Stellar x402",
        mimeType: "model/gltf-binary",
      },
    },
    facilitatorClient,
    [{ network: config.network, server: serverScheme }]
  );
}

export interface ProtocolTraceStep {
  step: number;
  label: string;
  status: "info" | "402" | "signing" | "settled" | "success" | "blocked";
  detail: string;
  timestamp: string;
  payload?: Record<string, unknown>;
}

export interface ExecuteX402Result {
  success: boolean;
  blockedByBudget?: boolean;
  error?: string;
  trace: ProtocolTraceStep[];
  txHash?: string;
  payer?: string;
  payTo?: string;
  explorerUrl?: string;
  tokenAmount?: string;
  tokenSymbol?: string;
  downloadedBytes?: number;
}

export async function executeLiveX402Purchase(params: {
  baseUrl: string;
  assetId: string;
  maxBudgetUsd: number;
  config: X402RuntimeConfig;
  mode: "human-demo" | "ai-agent";
}): Promise<ExecuteX402Result> {
  const { baseUrl, assetId, maxBudgetUsd, config, mode } = params;
  const trace: ProtocolTraceStep[] = [];
  const stamp = () => new Date().toISOString();

  const targetUrl = `${baseUrl}/api/assets/${encodeURIComponent(assetId)}/download`;

  // Step 1: Probe endpoint (unpaid) so we capture the genuine HTTP 402 challenge
  trace.push({
    step: 1,
    label: mode === "ai-agent" ? "AI Agent HTTP Request" : "Client Checkout Request",
    status: "info",
    detail: `GET /api/assets/${assetId}/download (no payment header)`,
    timestamp: stamp(),
  });

  const probeRes = await fetch(targetUrl);
  const paymentReqHeader = probeRes.headers.get("payment-required");

  let decodedReq: any = null;
  if (paymentReqHeader) {
    try {
      decodedReq = JSON.parse(
        Buffer.from(paymentReqHeader, "base64").toString("utf8")
      );
    } catch {
      decodedReq = { raw: paymentReqHeader.slice(0, 80) + "..." };
    }
  }

  if (probeRes.status !== 402 || !decodedReq) {
    return {
      success: false,
      error: `Expected HTTP 402 challenge, received ${probeRes.status}`,
      trace,
    };
  }

  const accept = decodedReq.accepts?.[0];
  const atomicAmount = accept?.amount || "0";
  const humanTokens = (Number(atomicAmount) / 1e7).toFixed(2);
  const estUsd =
    config.paymentAsset === "XLM"
      ? Number(humanTokens) / config.xlmPerUsd
      : Number(humanTokens);

  trace.push({
    step: 2,
    label: "HTTP 402 Payment Required",
    status: "402",
    detail: `Server demanded ${humanTokens} ${config.paymentAsset} (~$${estUsd.toFixed(2)}) on ${config.network} -> ${accept?.payTo?.slice(0, 10)}...`,
    timestamp: stamp(),
    payload: {
      httpStatus: 402,
      scheme: accept?.scheme,
      network: accept?.network,
      assetContract: accept?.asset,
      atomicAmount,
      payTo: accept?.payTo,
      feesSponsored: accept?.extra?.areFeesSponsored ?? true,
    },
  });

  // Step 3: Enforce Spend Controls (Budget Guard)
  const maxAtomicTokens =
    config.paymentAsset === "XLM"
      ? BigInt(Math.floor(maxBudgetUsd * config.xlmPerUsd * 1e7))
      : BigInt(Math.floor(maxBudgetUsd * 1e7));

  if (BigInt(atomicAmount) > maxAtomicTokens) {
    trace.push({
      step: 3,
      label: "Spend Control Guard Blocked",
      status: "blocked",
      detail: `Price $${estUsd.toFixed(2)} exceeds configured Spend Guard cap ($${maxBudgetUsd.toFixed(2)}). Aborted before signing.`,
      timestamp: stamp(),
    });
    return {
      success: false,
      blockedByBudget: true,
      error: `Blocked by x402 Spend Controls: $${estUsd.toFixed(2)} > max budget $${maxBudgetUsd.toFixed(2)}`,
      trace,
    };
  }

  trace.push({
    step: 3,
    label: "Soroban Auth Entry Signed",
    status: "signing",
    detail: `SpendControls OK (<= $${maxBudgetUsd.toFixed(2)}). Signing SEP-43 Ed25519 Soroban authorization with ${config.buyerPublicKey.slice(0, 10)}...`,
    timestamp: stamp(),
  });

  // Step 4: Execute real @x402/fetch payment and settlement on Stellar Testnet
  const buyerSigner = createEd25519Signer(config.buyerSecretKey, config.network);
  const client = new x402Client()
    .register("stellar:*", new ExactStellarClientScheme(buyerSigner))
    .setSpendControls({
      maxAmountPerPayment: `$${maxBudgetUsd.toFixed(2)}`,
      allowedAssets: [
        {
          network: config.network,
          asset: config.assetContractId,
          maxAmountPerPayment: maxAtomicTokens.toString(),
        },
      ],
    });

  const paidFetch = wrapFetchWithPayment(fetch, client);
  const paidRes = await paidFetch(targetUrl, { method: "GET" });

  if (!paidRes.ok) {
    const errText = await paidRes.text();
    trace.push({
      step: 4,
      label: "Settlement Failed",
      status: "blocked",
      detail: `HTTP ${paidRes.status}: ${errText.slice(0, 180)}`,
      timestamp: stamp(),
    });
    return {
      success: false,
      error: `Payment failed (${paidRes.status}): ${errText}`,
      trace,
    };
  }

  const paymentRespHeader = paidRes.headers.get("payment-response");
  let settlement: any = {};
  if (paymentRespHeader) {
    try {
      settlement = JSON.parse(
        Buffer.from(paymentRespHeader, "base64").toString("utf8")
      );
    } catch {
      settlement = {};
    }
  }

  const fileArrayBuf = await paidRes.arrayBuffer();
  const txHash: string = settlement.transaction || "";
  const explorerSegment =
    config.network === STELLAR_PUBNET_CAIP2 ? "public" : "testnet";
  const explorerUrl = txHash
    ? `https://stellar.expert/explorer/${explorerSegment}/tx/${txHash}`
    : "";

  trace.push({
    step: 4,
    label: "Settled On-Chain (Stellar Ledger)",
    status: "settled",
    detail: `Confirmed on ${config.network} | Tx: ${txHash.slice(0, 16)}... (fee sponsored by facilitator)`,
    timestamp: stamp(),
    payload: {
      txHash,
      payer: settlement.payer || config.buyerPublicKey,
      payTo: accept?.payTo,
      explorerUrl,
    },
  });

  trace.push({
    step: 5,
    label: "HTTP 200 OK — GLB Delivered",
    status: "success",
    detail: `Unlocked & verified binary model (${(fileArrayBuf.byteLength / 1024).toFixed(1)} KB .glb) ready for download.`,
    timestamp: stamp(),
  });

  return {
    success: true,
    trace,
    txHash,
    payer: settlement.payer || config.buyerPublicKey,
    payTo: accept?.payTo || config.creatorPublicKey,
    explorerUrl,
    tokenAmount: humanTokens,
    tokenSymbol: config.paymentAsset,
    downloadedBytes: fileArrayBuf.byteLength,
  };
}

export async function fetchStellarBalances(publicKey: string, isPubnet: boolean) {
  if (!publicKey || !publicKey.startsWith("G")) {
    return { xlm: "0.00", usdc: "0.00" };
  }
  const horizonUrl = isPubnet
    ? "https://horizon.stellar.org"
    : "https://horizon-testnet.stellar.org";
  try {
    const server = new StellarSdk.Horizon.Server(horizonUrl);
    const account = await server.loadAccount(publicKey);
    const xlmBal = account.balances.find((b) => b.asset_type === "native");
    const usdcBal = account.balances.find(
      (b) =>
        (b.asset_type === "credit_alphanum4" ||
          b.asset_type === "credit_alphanum12") &&
        b.asset_code === "USDC"
    );
    return {
      xlm: xlmBal ? Number(xlmBal.balance).toFixed(2) : "0.00",
      usdc: usdcBal ? Number(usdcBal.balance).toFixed(2) : "0.00",
    };
  } catch {
    return { xlm: "0.00", usdc: "0.00" };
  }
}
