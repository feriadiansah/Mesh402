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

const DATA_DIR = path.resolve(process.cwd(), "data");
const ASSETS_FILE = path.join(DATA_DIR, "assets.json");
const RECEIPTS_FILE = path.join(DATA_DIR, "receipts.json");
const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

function getFileSizeKb(filename: string): number {
  const full = path.join(UPLOADS_DIR, filename);
  if (!fs.existsSync(full)) return 120;
  return Number((fs.statSync(full).size / 1024).toFixed(1));
}

function buildSeedAssets(defaultCreatorAddress: string): Asset3D[] {
  const now = new Date().toISOString();
  return [
    {
      id: "orbital-relay-satellite",
      indexLabel: "01",
      title: "Orbital Relay Satellite",
      category: "Sci-Fi",
      description:
        "Game-ready PBR orbital communication satellite with dual articulated solar wings, gyroscopic stabilizer rings, and emissive telemetry beacon.",
      priceUsd: 0.08,
      filename: "orbital-relay-satellite.glb",
      fileSizeKb: getFileSizeKb("orbital-relay-satellite.glb"),
      polygons: "8.4K tris",
      materials: 5,
      creatorName: "Raka Pratama",
      creatorLocation: "Depok, ID",
      creatorAddress: defaultCreatorAddress,
      accentColor: "#2563EB",
      cardTheme: "indigo",
      license: "Commercial + AI Training OK",
      downloads: 18,
      createdAt: now,
      tags: ["satellite", "space", "sci-fi", "stellar", "pbr"],
    },
    {
      id: "aegis-companion-bot",
      indexLabel: "02",
      title: "Aegis Companion Bot",
      category: "Characters",
      description:
        "Stylized bipedal companion droid with ceramic shell, glowing cyan optical visor, articulated shoulder joints, and clean UV-ready proportions.",
      priceUsd: 0.12,
      filename: "aegis-companion-bot.glb",
      fileSizeKb: getFileSizeKb("aegis-companion-bot.glb"),
      polygons: "14.2K tris",
      materials: 4,
      creatorName: "Nadia Kusuma",
      creatorLocation: "Bandung, ID",
      creatorAddress: defaultCreatorAddress,
      accentColor: "#F97316",
      cardTheme: "coral",
      license: "Commercial + Game Engine",
      downloads: 29,
      createdAt: now,
      tags: ["robot", "character", "droid", "game", "companion"],
    },
    {
      id: "bauhaus-cantilever-chair",
      indexLabel: "03",
      title: "Bauhaus Cantilever Chair",
      category: "Furniture",
      description:
        "Architectural-grade tubular chrome cantilever lounge chair featuring oak shell backing and terracotta upholstery for ArchViz & WebXR scenes.",
      priceUsd: 0.05,
      filename: "bauhaus-cantilever-chair.glb",
      fileSizeKb: getFileSizeKb("bauhaus-cantilever-chair.glb"),
      polygons: "5.8K tris",
      materials: 3,
      creatorName: "Mateo Silva",
      creatorLocation: "Buenos Aires, AR",
      creatorAddress: defaultCreatorAddress,
      accentColor: "#C2410C",
      cardTheme: "obsidian",
      license: "Commercial + ArchViz",
      downloads: 41,
      createdAt: now,
      tags: ["chair", "furniture", "interior", "bauhaus", "archviz"],
    },
    {
      id: "prism-relic-monolith",
      indexLabel: "04",
      title: "Prism Relic Monolith",
      category: "Props",
      description:
        "Levitating emerald octahedron crystal encircled by brass astrolabe rings atop an obsidian ceremonial dais — built for RPG & Web3 worlds.",
      priceUsd: 0.06,
      filename: "prism-relic-monolith.glb",
      fileSizeKb: getFileSizeKb("prism-relic-monolith.glb"),
      polygons: "6.9K tris",
      materials: 3,
      creatorName: "Tunde Adebayo",
      creatorLocation: "Lagos, NG",
      creatorAddress: defaultCreatorAddress,
      accentColor: "#10B981",
      cardTheme: "emerald",
      license: "Commercial + AI Agent Ready",
      downloads: 15,
      createdAt: now,
      tags: ["crystal", "relic", "monolith", "prop", "fantasy"],
    },
    {
      id: "aero-x-racing-helmet",
      indexLabel: "05",
      title: "Aero-X Racing Helmet",
      category: "Wearables",
      description:
        "Aerodynamic full-face motorsport helmet with pearl shell, iridescent indigo visor shield, carbon rear spoiler, and crimson aero crest.",
      priceUsd: 0.1,
      filename: "aero-x-racing-helmet.glb",
      fileSizeKb: getFileSizeKb("aero-x-racing-helmet.glb"),
      polygons: "11.1K tris",
      materials: 4,
      creatorName: "Sari Dewi",
      creatorLocation: "Jakarta, ID",
      creatorAddress: defaultCreatorAddress,
      accentColor: "#E11D48",
      cardTheme: "cobalt",
      license: "Commercial + Avatar/VR",
      downloads: 23,
      createdAt: now,
      tags: ["helmet", "racing", "wearable", "avatar", "product"],
    },
  ];
}

export function initStore(defaultCreatorAddress: string) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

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
    fs.writeFileSync(RECEIPTS_FILE, JSON.stringify([], null, 2), "utf8");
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
