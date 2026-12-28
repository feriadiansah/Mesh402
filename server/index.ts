import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import multer from "multer";
import { validateStellarDestinationAddress, STELLAR_PUBNET_CAIP2 } from "@x402/stellar";
import {
  initStore,
  getAssets,
  getAssetById,
  addAsset,
  incrementDownloads,
  getReceipts,
  addReceipt,
  computeFeeComparison,
  type Asset3D,
} from "./store.js";
import {
  getRuntimeConfig,
  createX402DownloadMiddleware,
  executeLiveX402Purchase,
  fetchStellarBalances,
} from "./x402.js";

const PORT = Number(process.env.PORT || 3001);
const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");
const DIST_DIR = path.resolve(process.cwd(), "dist");

const config = getRuntimeConfig();
initStore(config.creatorPublicKey);

const app = express();
app.use(cors({ exposedHeaders: ["PAYMENT-REQUIRED", "PAYMENT-RESPONSE", "X-Mesh402-Asset"] }));
app.use(express.json());

// Short-lived download unlock tokens issued strictly after verified x402 settlement
const unlockedDownloads = new Map<string, { assetId: string; expiresAt: number }>();

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const safeBase = file.originalname
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, "-")
        .replace(/-+/g, "-");
      cb(null, `custom-${Date.now()}-${safeBase}`);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === ".glb" || ext === ".gltf") {
      cb(null, true);
    } else {
      cb(new Error("Only .glb or .gltf 3D asset files are supported."));
    }
  },
});

// 1. Health & live Stellar network balances
app.get("/api/health", async (_req, res) => {
  const isPubnet = config.network === STELLAR_PUBNET_CAIP2;
  const [creatorBalances, buyerBalances] = await Promise.all([
    fetchStellarBalances(config.creatorPublicKey, isPubnet),
    fetchStellarBalances(config.buyerPublicKey, isPubnet),
  ]);

  res.json({
    ok: true,
    service: "Mesh402 — Stellar x402 3D Asset Marketplace",
    network: config.network,
    paymentAsset: config.paymentAsset,
    assetContractId: config.assetContractId,
    xlmPerUsd: config.xlmPerUsd,
    facilitatorMode: config.facilitatorMode,
    wallets: {
      creator: {
        publicKey: config.creatorPublicKey,
        ...creatorBalances,
      },
      buyer: {
        publicKey: config.buyerPublicKey,
        ...buyerBalances,
      },
      facilitator: {
        publicKey: config.facilitatorPublicKey || null,
      },
    },
  });
});

// 1b. Live balance lookup for any connected Stellar wallet (e.g. Freighter)
app.get("/api/balance/:address", async (req, res) => {
  const address = String(req.params.address || "").trim();
  if (!validateStellarDestinationAddress(address)) {
    res.status(400).json({ error: "Invalid Stellar address" });
    return;
  }
  const isPubnet = config.network === STELLAR_PUBNET_CAIP2;
  const balances = await fetchStellarBalances(address, isPubnet);
  res.json({ address, network: config.network, ...balances });
});

// 2. Public Marketplace Catalog
app.get("/api/assets", (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category : "";
  const query = typeof req.query.q === "string" ? req.query.q.toLowerCase().trim() : "";

  let assets = getAssets();
  if (category && category !== "All") {
    assets = assets.filter((a) => a.category.toLowerCase() === category.toLowerCase());
  }
  if (query) {
    assets = assets.filter(
      (a) =>
        a.title.toLowerCase().includes(query) ||
        a.description.toLowerCase().includes(query) ||
        a.creatorName.toLowerCase().includes(query) ||
        a.creatorLocation.toLowerCase().includes(query) ||
        a.tags.some((t) => t.toLowerCase().includes(query))
    );
  }

  res.json({
    network: config.network,
    paymentAsset: config.paymentAsset,
    assets: assets.map((a) => ({
      ...a,
      previewUrl: `/api/assets/${a.id}/preview`,
      x402DownloadEndpoint: `/api/assets/${a.id}/download`,
      fees: computeFeeComparison(a.priceUsd),
    })),
  });
});

app.get("/api/assets/:id", (req, res) => {
  const asset = getAssetById(req.params.id);
  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  res.json({
    ...asset,
    previewUrl: `/api/assets/${asset.id}/preview`,
    x402DownloadEndpoint: `/api/assets/${asset.id}/download`,
    fees: computeFeeComparison(asset.priceUsd),
  });
});

// 3. Free 3D Preview Stream (used by interactive Studio Stage viewer)
app.get("/api/assets/:id/preview", (req, res) => {
  const asset = getAssetById(req.params.id);
  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  const filePath = path.join(UPLOADS_DIR, asset.filename);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "GLB file missing on disk" });
    return;
  }
  res.setHeader("Content-Type", "model/gltf-binary");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.sendFile(filePath);
});

// 4. Creator Upload Endpoint (Pure Marketplace — any creator can list a .glb with their Stellar G... wallet!)
app.post("/api/assets", upload.single("model"), (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "Please attach a .glb 3D model file." });
      return;
    }

    const title = String(req.body.title || "").trim();
    const description = String(req.body.description || "").trim();
    const category = (String(req.body.category || "Props") as Asset3D["category"]);
    const priceUsd = Number(req.body.priceUsd);
    const creatorName = String(req.body.creatorName || "Indie 3D Creator").trim();
    const creatorLocation = String(req.body.creatorLocation || "Depok, ID").trim();
    const creatorAddress =
      String(req.body.creatorAddress || "").trim() || config.creatorPublicKey;

    if (!title || title.length < 2) {
      res.status(400).json({ error: "Title must be at least 2 characters." });
      return;
    }
    if (!Number.isFinite(priceUsd) || priceUsd < 0.01 || priceUsd > 50) {
      res.status(400).json({ error: "Price must be between $0.01 and $50.00." });
      return;
    }
    if (!validateStellarDestinationAddress(creatorAddress)) {
      res.status(400).json({
        error: "Invalid Stellar payout address. Must be a valid G... or C... address.",
      });
      return;
    }

    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") +
      "-" +
      Date.now().toString(36);

    const themes: Asset3D["cardTheme"][] = [
      "indigo",
      "coral",
      "obsidian",
      "emerald",
      "cobalt",
    ];
    const accents = ["#2563EB", "#F97316", "#111114", "#10B981", "#E11D48"];
    const pick = Math.floor(Math.random() * themes.length);

    const created = addAsset({
      id: slug,
      title,
      category,
      description:
        description ||
        "Creator-uploaded 3D GLB model monetized directly via Stellar x402.",
      priceUsd: Number(priceUsd.toFixed(2)),
      filename: req.file.filename,
      fileSizeKb: Number((req.file.size / 1024).toFixed(1)),
      polygons: String(req.body.polygons || "Custom GLB"),
      materials: Number(req.body.materials || 1),
      creatorName,
      creatorLocation,
      creatorAddress,
      accentColor: accents[pick],
      cardTheme: themes[pick],
      license: String(req.body.license || "Commercial + AI Agent Ready"),
      tags: [category.toLowerCase(), "creator-upload", "glb"],
    });

    res.status(201).json({
      success: true,
      asset: {
        ...created,
        previewUrl: `/api/assets/${created.id}/preview`,
        x402DownloadEndpoint: `/api/assets/${created.id}/download`,
        fees: computeFeeComparison(created.priceUsd),
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Upload failed" });
  }
});

// 5. x402 Payment-Gated Commercial GLB Download Route (REAL HTTP 402 -> Stellar Soroban Settlement!)
app.use(createX402DownloadMiddleware(config));

app.get("/api/assets/:id/download", (req, res) => {
  const asset = getAssetById(req.params.id);
  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  const filePath = path.join(UPLOADS_DIR, asset.filename);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "GLB file missing on disk" });
    return;
  }

  incrementDownloads(asset.id);
  res.setHeader("Content-Type", "model/gltf-binary");
  res.setHeader("Content-Disposition", `attachment; filename="${asset.filename}"`);
  res.setHeader("X-Mesh402-Asset", asset.id);
  res.sendFile(filePath);
});

// 6. Demo Checkout & Autonomous AI Agent Runner (executes real @x402/fetch against /api/assets/:id/download!)
app.post("/api/demo/purchase", async (req, res) => {
  try {
    const assetId = String(req.body.assetId || "").trim();
    const mode = req.body.mode === "ai-agent" ? "ai-agent" : "human-demo";
    const maxBudgetUsd = Number(req.body.maxBudgetUsd ?? 1.0);

    const asset = getAssetById(assetId);
    if (!asset) {
      res.status(404).json({ error: "Asset not found" });
      return;
    }

    const result = await executeLiveX402Purchase({
      baseUrl: `http://127.0.0.1:${PORT}`,
      assetId: asset.id,
      maxBudgetUsd,
      config,
      mode,
    });

    if (!result.success) {
      res.status(result.blockedByBudget ? 403 : 500).json(result);
      return;
    }

    const fees = computeFeeComparison(asset.priceUsd);
    const receipt = {
      id: `rcpt_${crypto.randomBytes(6).toString("hex")}`,
      assetId: asset.id,
      assetTitle: asset.title,
      mode,
      priceUsd: asset.priceUsd,
      tokenAmount: result.tokenAmount || "0",
      tokenSymbol: result.tokenSymbol || config.paymentAsset,
      network: config.network,
      payer: result.payer || config.buyerPublicKey,
      payTo: result.payTo || asset.creatorAddress,
      txHash: result.txHash || "",
      explorerUrl: result.explorerUrl || "",
      creatorNetUsd: fees.mesh402.creatorNetUsd,
      platformFeeUsd: fees.mesh402.platformFeeUsd,
      web2SavedUsd: fees.savedUsd,
      timestamp: new Date().toISOString(),
    } as const;

    addReceipt({ ...receipt });

    // Mint a 10-minute browser download token bound to this verified settlement
    const downloadToken = crypto.randomBytes(16).toString("hex");
    unlockedDownloads.set(downloadToken, {
      assetId: asset.id,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    res.json({
      ...result,
      receipt,
      downloadUrl: `/api/downloads/${downloadToken}`,
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || "Unexpected purchase error",
      trace: [],
    });
  }
});

// 7. Browser file download endpoint after verified settlement
app.get("/api/downloads/:token", (req, res) => {
  const entry = unlockedDownloads.get(req.params.token);
  if (!entry || entry.expiresAt < Date.now()) {
    res.status(404).json({ error: "Download token expired or invalid" });
    return;
  }
  const asset = getAssetById(entry.assetId);
  if (!asset) {
    res.status(404).json({ error: "Asset not found" });
    return;
  }
  const filePath = path.join(UPLOADS_DIR, asset.filename);
  res.setHeader("Content-Type", "model/gltf-binary");
  res.setHeader("Content-Disposition", `attachment; filename="${asset.filename}"`);
  res.sendFile(filePath);
});

// 8. Recent verified on-chain receipts
app.get("/api/receipts", (_req, res) => {
  res.json({ receipts: getReceipts() });
});

// Serve built React app in production mode (`npm run build && npm start`)
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`\n🚀 Mesh402 Stellar x402 API listening on http://localhost:${PORT}`);
  console.log(`   Network     : ${config.network}`);
  console.log(`   Asset       : ${config.paymentAsset} (${config.assetContractId})`);
  console.log(`   Facilitator : ${config.facilitatorMode}`);
  console.log(`   x402 Route  : GET /api/assets/:id/download\n`);
});
