export interface FeeComparison {
  priceUsd: number;
  mesh402: {
    creatorNetUsd: number;
    creatorPct: number;
    platformFeeUsd: number;
    networkFeeUsd: number;
    settlementTime: string;
  };
  web2: {
    creatorNetUsd: number;
    creatorPct: number;
    totalFeeUsd: number;
    feePct: number;
    settlementTime: string;
  };
  savedUsd: number;
}

export interface Asset3D {
  id: string;
  indexLabel: string;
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
  previewUrl: string;
  x402DownloadEndpoint: string;
  fees: FeeComparison;
}

export interface ProtocolTraceStep {
  step: number;
  label: string;
  status: "info" | "402" | "signing" | "settled" | "success" | "blocked";
  detail: string;
  timestamp: string;
  payload?: Record<string, unknown>;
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

export interface PurchaseResponse {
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
  downloadUrl?: string;
  receipt?: PurchaseReceipt;
}

export interface HealthInfo {
  ok: boolean;
  service: string;
  network: string;
  paymentAsset: "XLM" | "USDC";
  assetContractId: string;
  xlmPerUsd: number;
  facilitatorMode: string;
  wallets: {
    creator: { publicKey: string; xlm: string; usdc: string };
    buyer: { publicKey: string; xlm: string; usdc: string };
    facilitator: { publicKey: string | null };
  };
}

export interface StageSettings {
  autoRotate: boolean;
  rotateSpeed: number;
  wireframe: boolean;
  backdrop: "studio-light" | "warm-sand" | "obsidian";
  exposure: number;
  bloomStrength: number;
  pbrDetail: boolean;
  resetNonce: number;
}
