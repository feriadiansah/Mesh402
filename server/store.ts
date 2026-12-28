import fs from "node:fs";
import path from "node:path";

export interface Asset3D {
  id: string;
  indexLabel: string; // "01", "02", etc. for Folder-Tab cards
  title: string;
  category: "Sci-Fi" | "Characters" | "Furniture" | "Props" | "Wearables";
  description: string;
  priceUsd: number;
  filename: string;
  fileSizeKb: number;
  polygons: string;
  materials: number;
  creatorName: string;
  creatorLocation: string;
  creatorAddress: string;
  accentColor: string;
  cardTheme: "indigo" | "coral" | "obsidian" | "emerald" | "cobalt";
  license: string;
  downloads: number;
  createdAt: string;
  tags: string[];
}

export interface PurchaseReceipt {
  id: string;
  assetId: string;
  assetTitle: string;
  mode: "human-demo" | "ai-agent" | "external-x402";
  priceUsd: number;
  tokenAmount: string;
  tokenSymbol: string;
  network: string;
  payer: string;
  payTo: string;
  txHash: string;
  explorerUrl: string;
  creatorNetUsd: number;
  platformFeeUsd: number;
  web2SavedUsd: number;
  timestamp: string;
}

const IS_VERCEL = Boolean(process.env.VERCEL);
const BUNDLED_UPLOADS_DIR = path.resolve(process.cwd(), "uploads");
export const WRITABLE_UPLOADS_DIR = IS_VERCEL
  ? path.join("/tmp", "mesh402-uploads")
  : BUNDLED_UPLOADS_DIR;
const DATA_DIR = IS_VERCEL
  ? path.join("/tmp", "mesh402-data")
  : path.resolve(process.cwd(), "data");
const ASSETS_FILE = path.join(DATA_DIR, "assets.json");
const RECEIPTS_FILE = path.join(DATA_DIR, "receipts.json");

export function resolveUploadPath(filename: string): string | null {
  const writableCandidate = path.join(WRITABLE_UPLOADS_DIR, filename);
  if (fs.existsSync(writableCandidate)) return writableCandidate;
  const bundledCandidate = path.join(BUNDLED_UPLOADS_DIR, filename);
  if (fs.existsSync(bundledCandidate)) return bundledCandidate;
  return null;
}

function getFileSizeKb(filename: string): number {
  const full = resolveUploadPath(filename);
  if (!full) return 120;
  return Number((fs.statSync(full).size / 1024).toFixed(1));
}

function buildSeedAssets(defaultCreatorAddress: string): Asset3D[] {
  const now = new Date().toISOString();
  return [
    {
      id: "vintage-slr-camera",
      indexLabel: "01",
      title: "Vintage SLR Film Camera",
      category: "Props",
      description:
        "Photogrammetry-scanned 35mm analog SLR camera with weathered leather grip, optical glass lens, brushed metal dials, and 1K PBR normal/roughness maps (CC0).",
      priceUsd: 0.08,
      filename: "vintage-slr-camera.glb",
      fileSizeKb: getFileSizeKb("vintage-slr-camera.glb"),
      polygons: "28.4K tris",
      materials: 3,
      creatorName: "Raka Pratama",
      creatorLocation: "Depok, ID",
      creatorAddress: defaultCreatorAddress,
      accentColor: "#2563EB",
      cardTheme: "obsidian",
      license: "CC0 / Commercial OK",
      downloads: 24,
      createdAt: now,
      tags: ["camera", "vintage", "photogrammetry", "pbr", "prop"],
    },
    {
      id: "midcentury-armchair",
      indexLabel: "02",
      title: "Mid-Century Velvet Armchair",
      category: "Furniture",
      description:
        "Photorealistic scanned green velvet lounge armchair with turned hardwood legs, realistic fabric weave normals, and ArchViz-ready real-world scale (CC0).",
      priceUsd: 0.05,
      filename: "midcentury-armchair.glb",
      fileSizeKb: getFileSizeKb("midcentury-armchair.glb"),
      polygons: "6.2K tris",
      materials: 1,
      creatorName: "Nadia Kusuma",
      creatorLocation: "Bandung, ID",
      creatorAddress: defaultCreatorAddress,
      accentColor: "#10B981",
      cardTheme: "emerald",
      license: "CC0 / ArchViz OK",
      downloads: 41,
      createdAt: now,
      tags: ["chair", "armchair", "furniture", "archviz", "velvet"],
    },
    {
      id: "brass-field-lantern",
      indexLabel: "03",
      title: "Weathered Brass Lantern",
      category: "Props",
      description:
        "High-detail antique brass oil lantern featuring authentic surface oxidation, edge wear, glass globe enclosure, and PBR metallic-roughness maps (CC0).",
      priceUsd: 0.06,
      filename: "brass-field-lantern.glb",
      fileSizeKb: getFileSizeKb("brass-field-lantern.glb"),
      polygons: "31.0K tris",
      materials: 2,
      creatorName: "Mateo Silva",
      creatorLocation: "Buenos Aires, AR",
      creatorAddress: defaultCreatorAddress,
      accentColor: "#D97706",
      cardTheme: "indigo",
      license: "CC0 / Game Engine OK",
      downloads: 19,
      createdAt: now,
      tags: ["lantern", "brass", "antique", "prop", "pbr"],
    },
    {
      id: "tufted-leather-chair",
      indexLabel: "04",
      title: "Tufted Leather Armchair",
      category: "Furniture",
      description:
        "Classic tufted upholstered armchair with fine leather grain bump maps, natural crease shading, and clean game/ArchViz topology (CC0).",
      priceUsd: 0.07,
      filename: "tufted-leather-chair.glb",
      fileSizeKb: getFileSizeKb("tufted-leather-chair.glb"),
      polygons: "8.1K tris",
      materials: 1,
      creatorName: "Tunde Adebayo",
      creatorLocation: "Lagos, NG",
      creatorAddress: defaultCreatorAddress,
      accentColor: "#C2410C",
      cardTheme: "coral",
      license: "CC0 / Commercial OK",
      downloads: 33,
      createdAt: now,
      tags: ["chair", "leather", "furniture", "interior", "pbr"],
    },
    {
      id: "antique-brass-register",
      indexLabel: "05",
      title: "Antique Brass Register",
      category: "Props",
      description:
        "Intricate vintage brass cash register with glass display window, metallic key detail, and full 1K PBR diffuse, normal, and ARM textures (CC0).",
      priceUsd: 0.1,
      filename: "antique-brass-register.glb",
      fileSizeKb: getFileSizeKb("antique-brass-register.glb"),
      polygons: "16.5K tris",
      materials: 2,
      creatorName: "Sari Dewi",
      creatorLocation: "Jakarta, ID",
      creatorAddress: defaultCreatorAddress,
      accentColor: "#E11D48",
      cardTheme: "cobalt",
      license: "CC0 / Commercial OK",
      downloads: 17,
      createdAt: now,
      tags: ["register", "antique", "brass", "prop", "vintage"],
    },
  ];
}

function buildInitialVerifiedReceipts(defaultCreatorAddress: string): PurchaseReceipt[] {
  return [
    {
      id: "rcpt_verified_testnet_01",
      assetId: "vintage-slr-camera",
      assetTitle: "Vintage SLR Film Camera",
      mode: "ai-agent",
      priceUsd: 0.08,
      tokenAmount: "0.80",
      tokenSymbol: "XLM",
      network: "stellar:testnet",
      payer: "GABZRYTLPHPOKVFSFARY4WNA2LAYAGWDOD7LPRSQ5LF5ZGV4XBYOVOQD",
      payTo: defaultCreatorAddress || "GC7RQJPS2BQHX3FKCFCY3RJIA3ZVVHWEKOSOIBJIO352SSLNT4QYI5BR",
      txHash: "4665e2e0f4112937b4a411b3ba9872cc3c2ff499f0f8f3f626f9190c16c3038e",
      explorerUrl:
        "https://stellar.expert/explorer/testnet/tx/4665e2e0f4112937b4a411b3ba9872cc3c2ff499f0f8f3f626f9190c16c3038e",
      creatorNetUsd: 0.0776,
      platformFeeUsd: 0.0024,
      web2SavedUsd: 0.0776,
      timestamp: "2026-12-28T01:58:00.000Z",
    },
  ];
}

export function initStore(defaultCreatorAddress: string) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(WRITABLE_UPLOADS_DIR, { recursive: true });

  if (!fs.existsSync(ASSETS_FILE)) {
    const seeded = buildSeedAssets(defaultCreatorAddress);
    fs.writeFileSync(ASSETS_FILE, JSON.stringify(seeded, null, 2), "utf8");
  } else {
    // Ensure seeded assets point to active .env creator wallet if placeholder was stored
    const assets = getAssets();
    let changed = false;
    for (const a of assets) {
      if (!a.creatorAddress || a.creatorAddress.startsWith("G...")) {
        a.creatorAddress = defaultCreatorAddress;
        changed = true;
      }
    }
    if (changed) {
      fs.writeFileSync(ASSETS_FILE, JSON.stringify(assets, null, 2), "utf8");
    }
  }

  if (!fs.existsSync(RECEIPTS_FILE)) {
    fs.writeFileSync(
      RECEIPTS_FILE,
      JSON.stringify(buildInitialVerifiedReceipts(defaultCreatorAddress), null, 2),
      "utf8"
    );
  }
}

export function getAssets(): Asset3D[] {
  if (!fs.existsSync(ASSETS_FILE)) return [];
  return JSON.parse(fs.readFileSync(ASSETS_FILE, "utf8")) as Asset3D[];
}

export function getAssetById(id: string): Asset3D | undefined {
  return getAssets().find((a) => a.id === id);
}

export function addAsset(
  input: Omit<Asset3D, "indexLabel" | "downloads" | "createdAt">
): Asset3D {
  const assets = getAssets();
  const nextIdx = String(assets.length + 1).padStart(2, "0");
  const newAsset: Asset3D = {
    ...input,
    indexLabel: nextIdx,
    downloads: 0,
    createdAt: new Date().toISOString(),
  };
  assets.unshift(newAsset);
  // Re-number index labels nicely
  assets.forEach((a, i) => {
    a.indexLabel = String(i + 1).padStart(2, "0");
  });
  fs.writeFileSync(ASSETS_FILE, JSON.stringify(assets, null, 2), "utf8");
  return newAsset;
}

export function incrementDownloads(assetId: string) {
  const assets = getAssets();
  const found = assets.find((a) => a.id === assetId);
  if (found) {
    found.downloads += 1;
    fs.writeFileSync(ASSETS_FILE, JSON.stringify(assets, null, 2), "utf8");
  }
}

export function getReceipts(): PurchaseReceipt[] {
  if (!fs.existsSync(RECEIPTS_FILE)) return [];
  return JSON.parse(fs.readFileSync(RECEIPTS_FILE, "utf8")) as PurchaseReceipt[];
}

export function addReceipt(receipt: PurchaseReceipt) {
  const receipts = getReceipts();
  receipts.unshift(receipt);
  fs.writeFileSync(
    RECEIPTS_FILE,
    JSON.stringify(receipts.slice(0, 50), null, 2),
    "utf8"
  );
}

export function computeFeeComparison(priceUsd: number) {
  // Traditional Web2 (e.g. Gumroad 10% + Card 2.9%+$0.30 + PayPal Intl 4.4%+$0.30 + 3.5% FX)
  const web2PercentFee = priceUsd * (0.1 + 0.029 + 0.044 + 0.035);
  const web2FixedFee = 0.6;
  const web2TotalFee = Math.min(priceUsd, Number((web2PercentFee + web2FixedFee).toFixed(4)));
  const web2CreatorNet = Math.max(0, Number((priceUsd - web2TotalFee).toFixed(4)));
  const web2EffectivePct = priceUsd > 0 ? Math.round((web2TotalFee / priceUsd) * 100) : 0;

  // Mesh402 on Stellar x402 (3% flat platform fee + <$0.00001 Stellar network fee)
  const stellarPlatformFee = Number((priceUsd * 0.03).toFixed(4));
  const stellarCreatorNet = Number((priceUsd - stellarPlatformFee).toFixed(4));

  return {
    priceUsd,
    mesh402: {
      creatorNetUsd: stellarCreatorNet,
      creatorPct: 97,
      platformFeeUsd: stellarPlatformFee,
      networkFeeUsd: 0.00001,
      settlementTime: "~5 seconds",
    },
    web2: {
      creatorNetUsd: web2CreatorNet,
      creatorPct: Math.max(0, 100 - web2EffectivePct),
      totalFeeUsd: web2TotalFee,
      feePct: web2EffectivePct,
      settlementTime: "7–14 days",
    },
    savedUsd: Number(Math.max(0, stellarCreatorNet - web2CreatorNet).toFixed(4)),
  };
}
