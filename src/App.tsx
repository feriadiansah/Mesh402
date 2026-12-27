import {
  Bot,
  Box,
  ExternalLink,
  Plus,
  Receipt,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { FloatingInspector } from "./components/FloatingInspector";
import { FolderCatalog } from "./components/FolderCatalog";
import { StudioStage3D } from "./components/StudioStage3D";
import { UploadModal } from "./components/UploadModal";
import type {
  Asset3D,
  HealthInfo,
  PurchaseReceipt,
  StageSettings,
} from "./types";

export default function App() {
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [assets, setAssets] = useState<Asset3D[]>([]);
  const [activeAsset, setActiveAsset] = useState<Asset3D | null>(null);
  const [receipts, setReceipts] = useState<PurchaseReceipt[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [stageSettings, setStageSettings] = useState<StageSettings>({
    autoRotate: true,
    rotateSpeed: 1.0,
    wireframe: false,
    backdrop: "studio-light",
    exposure: 1.1,
    resetNonce: 0,
  });

  const loadAll = useCallback(async () => {
    try {
      const [hRes, aRes, rRes] = await Promise.all([
        fetch("/api/health"),
        fetch("/api/assets"),
        fetch("/api/receipts"),
      ]);
      const [hData, aData, rData] = await Promise.all([
        hRes.json(),
        aRes.json(),
        rRes.json(),
      ]);
      setHealth(hData);
      setAssets(aData.assets || []);
      setReceipts(rData.receipts || []);
      setActiveAsset((prev) => {
        if (prev) {
          const refreshed = (aData.assets || []).find(
            (x: Asset3D) => x.id === prev.id,
          );
          if (refreshed) return refreshed;
        }
        return (aData.assets || [])[0] || null;
      });
    } catch (err) {
      console.error("Failed to fetch initial data:", err);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#111114]">
      {/* Minimalist Top Studio Navigation */}
      <header className="sticky top-0 z-30 bg-[#F5F4F0]/85 backdrop-blur-md border-b border-black/8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#111114] text-white flex items-center justify-center shadow-sm">
              <Box className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-lg tracking-tight">
                  Mesh402
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#2563EB]/10 text-[#2563EB] font-mono text-[10px] font-semibold">
                  STELLAR x402
                </span>
              </div>
              <p className="text-[11px] text-black/50 hidden sm:block">
                3D Asset Studio · 97% Instant Payout · Humans &amp; AI Agents
              </p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-black/65">
            <a href="#stage" className="hover:text-black transition-colors">
              3D Stage
            </a>
            <a href="#catalog" className="hover:text-black transition-colors">
              Catalog ({assets.length})
            </a>
            <a href="#ledger" className="hover:text-black transition-colors">
              On-Chain Receipts ({receipts.length})
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-black/10 text-[11px] font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{health?.network || "stellar:testnet"}</span>
            </div>
            <button
              onClick={() => setUploadOpen(true)}
              className="px-3.5 py-2 rounded-full bg-[#111114] hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Upload .GLB
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-16">
        {/* HERO: Studio Stage + Floating Dark Inspector (Proposal 1 Signature Layout) */}
        <section id="stage" className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-black/10 text-[11px] font-mono text-black/75 mb-3">
                <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
                Stellar Hacks: Full Orbit · HTTP 402 Pay-Per-Download 3D
                Marketplace
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] max-w-3xl">
                Sell 3D models globally.{" "}
                <span className="text-[#2563EB]">Keep 97% in 5 seconds.</span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-black/60 max-w-md leading-relaxed">
              A direct marketplace for 3D digital assets — no heavy cuts, just a
              small 3% fee per transaction. Preview live and unlock via{" "}
              <strong className="text-black">Stellar x402</strong> from your
              browser or AI agent.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-8">
              <StudioStage3D
                asset={activeAsset}
                assets={assets}
                onSelectAsset={(a) => setActiveAsset(a)}
                settings={stageSettings}
              />
            </div>

            <div className="lg:col-span-4">
              <FloatingInspector
                asset={activeAsset}
                health={health}
                settings={stageSettings}
                onUpdateSettings={(patch) =>
                  setStageSettings((prev) => ({ ...prev, ...patch }))
                }
                onPurchaseCompleted={loadAll}
              />
            </div>
          </div>
        </section>

        {/* SECTION 2: Folder-Tab Catalog + Emerging Market Calculator */}
        <FolderCatalog
          assets={assets}
          activeAssetId={activeAsset?.id || null}
          onSelectAsset={(a) => setActiveAsset(a)}
          onOpenUpload={() => setUploadOpen(true)}
        />

        {/* SECTION 3: Verified Stellar On-Chain Settlement Ledger */}
        <section id="ledger" className="space-y-5 pb-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-[#2563EB] font-semibold">
                03 // ON-CHAIN VERIFICATION
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 flex items-center gap-2.5">
                <Receipt className="w-6 h-6 text-[#2563EB]" />
                Recent Stellar x402 Settlements
              </h2>
            </div>
            <span className="text-xs font-mono text-black/50">
              Every row links to a live Stellar Testnet transaction
            </span>
          </div>

          {receipts.length === 0 ? (
            <div className="rounded-[24px] bg-white border border-black/10 p-8 text-center">
              <p className="text-sm font-medium text-black/70">
                No on-chain settlements recorded yet in this session.
              </p>
              <p className="text-xs text-black/50 mt-1">
                Click <strong>Buy &amp; Unlock GLB</strong> or{" "}
                <strong>Run Autonomous AI Agent Purchase</strong> in the
                Floating Inspector above to settle your first live Stellar
                Testnet x402 transaction!
              </p>
            </div>
          ) : (
            <div className="rounded-[24px] bg-white border border-black/10 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-black/[0.03] border-b border-black/10 font-mono text-[11px] uppercase text-black/55">
                    <tr>
                      <th className="py-3.5 px-5">Asset</th>
                      <th className="py-3.5 px-4">Mode</th>
                      <th className="py-3.5 px-4">Settled</th>
                      <th className="py-3.5 px-4">Creator Net</th>
                      <th className="py-3.5 px-4">Tx Hash (Stellar Testnet)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/8">
                    {receipts.map((r) => (
                      <tr key={r.id} className="hover:bg-black/[0.015]">
                        <td className="py-3.5 px-5 font-semibold">
                          {r.assetTitle}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold ${
                              r.mode === "ai-agent"
                                ? "bg-emerald-500/15 text-emerald-700"
                                : "bg-blue-500/15 text-blue-700"
                            }`}
                          >
                            {r.mode === "ai-agent" ? (
                              <Bot className="w-3 h-3" />
                            ) : (
                              <Wallet className="w-3 h-3" />
                            )}
                            {r.mode}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono">
                          ${r.priceUsd.toFixed(2)}{" "}
                          <span className="text-black/45">
                            ({r.tokenAmount} {r.tokenSymbol})
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-emerald-700 font-semibold">
                          ${r.creatorNetUsd.toFixed(3)} (97%)
                        </td>
                        <td className="py-3.5 px-4 font-mono">
                          {r.explorerUrl ? (
                            <a
                              href={r.explorerUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[#2563EB] hover:underline"
                            >
                              {r.txHash.slice(0, 14)}...{r.txHash.slice(-6)}
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            "-"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>

      <UploadModal
        open={uploadOpen}
        defaultCreatorAddress={health?.wallets.creator.publicKey || ""}
        onClose={() => setUploadOpen(false)}
        onUploaded={(newAsset) => {
          loadAll();
          setActiveAsset(newAsset);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </div>
  );
}
