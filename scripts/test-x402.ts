import "dotenv/config";
import express from "express";
import * as StellarSdk from "@stellar/stellar-sdk";
import { x402Facilitator } from "@x402/core/facilitator";
import type { FacilitatorClient, SupportedResponse } from "@x402/core/server";
import { paymentMiddlewareFromConfig } from "@x402/express";
import { wrapFetchWithPayment } from "@x402/fetch";
import { x402Client } from "@x402/core/client";
import {
  createEd25519Signer,
  STELLAR_TESTNET_CAIP2,
  convertToTokenAmount,
} from "@x402/stellar";
import { ExactStellarScheme as ExactStellarServerScheme } from "@x402/stellar/exact/server";
import { ExactStellarScheme as ExactStellarClientScheme } from "@x402/stellar/exact/client";
import { ExactStellarScheme as ExactStellarFacilitatorScheme } from "@x402/stellar/exact/facilitator";

async function main() {
  const network = STELLAR_TESTNET_CAIP2;
  const creatorPub = process.env.CREATOR_PUBLIC_KEY!;
  const buyerSecret = process.env.BUYER_SECRET_KEY!;
  const facilitatorSecret = process.env.FACILITATOR_SECRET_KEY!;

  const xlmSacAddress = StellarSdk.Asset.native().contractId(
    StellarSdk.Networks.TESTNET
  );
  console.log("Native XLM SAC contract on Testnet:", xlmSacAddress);

  // 1. Self-hosted x402 Facilitator on Stellar Testnet
  const facilitatorSigner = createEd25519Signer(facilitatorSecret, network);
  const facilitator = new x402Facilitator().register(
    network,
    new ExactStellarFacilitatorScheme([facilitatorSigner], {
      areFeesSponsored: true,
    })
  );

  const localFacilitatorClient: FacilitatorClient = {
    verify: (payload, reqs) => facilitator.verify(payload, reqs),
    settle: (payload, reqs) => facilitator.settle(payload, reqs),
    getSupported: async () => facilitator.getSupported() as unknown as SupportedResponse,
  };

  // 2. Server scheme with native XLM SAC parser (1 USD = 10 XLM demo rate -> $0.05 = 0.5 XLM)
  const serverScheme = new ExactStellarServerScheme().registerMoneyParser(
    async (amount: string | number) => {
      const usd = Number(amount);
      const xlmAmount = (usd * 10).toFixed(7);
      return {
        amount: convertToTokenAmount(xlmAmount, 7),
        asset: xlmSacAddress,
        extra: { symbol: "XLM", displayUsd: `$${usd.toFixed(2)}` },
      };
    }
  );

  const app = express();
  app.use(
    paymentMiddlewareFromConfig(
      {
        "GET /api/test-paid": {
          accepts: {
            scheme: "exact",
            price: "$0.05",
            network,
            payTo: creatorPub,
          },
        },
      },
      localFacilitatorClient,
      [{ network, server: serverScheme }]
    )
  );

  app.get("/api/test-paid", (_req, res) => {
    res.json({ ok: true, message: "x402 Stellar Testnet payment settled!" });
  });

  const server = app.listen(3099, async () => {
    try {
      console.log("Test x402 server listening on :3099");

      // First check unpaid 402
      const unpaid = await fetch("http://localhost:3099/api/test-paid");
      console.log("1) Unpaid status:", unpaid.status, "| has PAYMENT-REQUIRED:", !!unpaid.headers.get("payment-required"));

      // Now run paid fetch with @x402/fetch
      const buyerSigner = createEd25519Signer(buyerSecret, network);
      const client = new x402Client()
        .register("stellar:*", new ExactStellarClientScheme(buyerSigner))
        .setSpendControls({
          allowedAssets: [
            {
              network,
              asset: xlmSacAddress,
              maxAmountPerPayment: "500000000", // max 50 XLM per payment
            },
          ],
        });
      const paidFetch = wrapFetchWithPayment(fetch, client);

      console.log("2) Executing real x402 payment on Stellar Testnet...");
      const res = await paidFetch("http://localhost:3099/api/test-paid");
      const paymentResponseHeader = res.headers.get("payment-response");
      console.log("3) Paid status:", res.status);
      console.log("4) Body:", await res.json());
      if (paymentResponseHeader) {
        const decoded = JSON.parse(
          Buffer.from(paymentResponseHeader, "base64").toString("utf8")
        );
        console.log("5) Decoded PAYMENT-RESPONSE:", decoded);
        if (decoded.transaction) {
          console.log(
            `✓ Stellar Expert URL: https://stellar.expert/explorer/testnet/tx/${decoded.transaction}`
          );
        }
      }
    } catch (err) {
      console.error("Test failed:", err);
      process.exitCode = 1;
    } finally {
      server.close();
    }
  });
}

main();
