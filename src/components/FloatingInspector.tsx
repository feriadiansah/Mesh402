import React, { useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MapPin,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Wallet,
  Zap,
} from "lucide-react";
import type {
  Asset3D,
  HealthInfo,
  PurchaseResponse,
  StageSettings,
} from "../types";

interface FloatingInspectorProps {
  asset: Asset3D | null;
  health: HealthInfo | null;
  walletMode: "demo" | "freighter";
  freighterAddress: string;
  freighterXlm: string;
  settings: StageSettings;
  onUpdateSettings: (patch: Partial<StageSettings>) => void;
  onPurchaseCompleted: () => void;
}

function shortAddr(addr?: string) {
  if (!addr || addr.length < 12) return addr || "-";
  return `${addr.slice(0, 5)}...${addr.slice(-4)}`;
}

export const FloatingInspector: React.FC<FloatingInspectorProps> = ({
  asset,
  health,
  walletMode,
  freighterAddress,
  freighterXlm,
  settings,
  onUpdateSettings,
  onPurchaseCompleted,
}) => {
  const [tab, setTab] = useState<"buy" | "view" | "api">("buy");
  const [agentOpen, setAgentOpen] = useState(false);
  const [maxBudgetUsd, setMaxBudgetUsd] = useState<number>(0.25);
  const [busyMode, setBusyMode] = useState<"human-demo" | "ai-agent" | null>(
    null
  );
  const [result, setResult] = useState<PurchaseResponse | null>(null);
  const [toast, setToast] = useState<{ kind: "success" | "blocked" | "error"; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Clear previous trace when user switches to a different 3D asset
  useEffect(() => {
    setResult(null);
  }, [asset?.id]);

  // Auto-dismiss top toast after 5 seconds
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!asset) {
    return (
      <div className="rounded-[28px] bg-[#121215] text-white p-6 border border-white/10 min-h-[540px] flex items-center justify-center text-sm text-white/50 font-mono">
        Select a 3D asset to inspect...
      </div>
    );
  }

  const xlmPerUsd = health?.xlmPerUsd ?? 10;
  const xlmPrice = (asset.priceUsd * xlmPerUsd).toFixed(2);
  const paymentSymbol = health?.paymentAsset || "XLM";

  async function runPurchase(mode: "human-demo" | "ai-agent") {
    if (!asset) return;
    setBusyMode(mode);
    setResult(null);
    try {
      const effectiveBudget =
        mode === "human-demo" ? Math.max(asset.priceUsd + 1, 5) : maxBudgetUsd;

      const res = await fetch("/api/demo/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: asset.id,
          mode,
          maxBudgetUsd: effectiveBudget,
        }),
      });
      const data = (await res.json()) as PurchaseResponse;
      setResult(data);
      if (data.success) {
        onPurchaseCompleted();
        setToast({
          kind: "success",
          message: `Settled on Stellar Testnet! ${asset.filename} unlocked.`,
        });
        // Automatically trigger browser .glb download for human checkout
        if (mode === "human-demo" && data.downloadUrl) {
          const link = document.createElement("a");
          link.href = data.downloadUrl;
          link.download = asset.filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      } else if (data.blockedByBudget) {
        setToast({
          kind: "blocked",
          message: `Blocked by Spend Guard: $${asset.priceUsd.toFixed(2)} exceeds Max $${maxBudgetUsd.toFixed(2)}.`,
        });
      } else {
        setToast({
          kind: "error",
          message: data.error || "Settlement failed.",
        });
      }
    } catch (err: any) {
      setResult({
        success: false,
        error: err?.message || "Network request failed",
        trace: [],
      });
    } finally {
      setBusyMode(null);
    }
  }

  const curlSnippet = `# 1) Probe endpoint -> returns HTTP 402 + PAYMENT-REQUIRED header
curl -i http://localhost:3001${asset.x402DownloadEndpoint}

# 2) Run autonomous AI Agent purchase via Stellar x402
npm run agent -- --query "${asset.title.split(" ")[0].toLowerCase()}" --max-budget ${maxBudgetUsd.toFixed(2)}`;

  function copySnippet() {
    navigator.clipboard.writeText(curlSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <aside className="rounded-[28px] bg-[#121215] text-white border border-white/10 shadow-[0_24px_60px_rgba(0,0,0,0.22)] flex flex-col overflow-hidden">
      {/* Floating Toast Notification */}
      {toast && (
        <div
          className={`fixed top-20 right-6 z-50 max-w-sm px-4 py-3 rounded-2xl shadow-2xl border text-xs font-medium flex items-center gap-2.5 animate-bounce ${
            toast.kind === "success"
              ? "bg-emerald-500 text-[#05180f] border-emerald-300"
              : toast.kind === "blocked"
              ? "bg-amber-400 text-[#1a1304] border-amber-200"
              : "bg-rose-500 text-white border-rose-300"
          }`}
        >
          {toast.kind === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
      {/* Top Inspector Header */}
      <div className="px-5 pt-5 pb-4 border-b border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 font-mono text-[11px] font-semibold">
              {asset.category.toUpperCase()}
            </span>
            <span className="text-[11px] font-mono text-white/45">
              #{asset.indexLabel}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            {health?.network || "stellar:testnet"}
          </span>
        </div>

        <h3 className="text-lg font-bold tracking-tight mt-2 leading-snug">
          {asset.title}
        </h3>
        <p className="text-xs text-white/55 mt-1 leading-relaxed">
          {asset.description}
        </p>

        {/* Clean 3-Tab Switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.06] mt-4">
          <button
            onClick={() => setTab("buy")}
            className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              tab === "buy"
                ? "bg-[#2563EB] text-white shadow-sm"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Buy
          </button>
          <button
            onClick={() => setTab("view")}
            className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              tab === "view"
                ? "bg-[#2563EB] text-white shadow-sm"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            3D View
          </button>
          <button
            onClick={() => setTab("api")}
            className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              tab === "api"
                ? "bg-[#2563EB] text-white shadow-sm"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            API
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div className="p-5 flex-1 flex flex-col gap-4 overflow-y-auto">
        {tab === "buy" && (
          <>
            {/* Minimalist Price & Creator Card */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                    Price
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-3xl font-bold font-display tracking-tight">
                      ${asset.priceUsd.toFixed(2)}
                    </span>
                    <span className="text-xs font-mono text-blue-300">
                      ({xlmPrice} {paymentSymbol})
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-mono font-medium">
                    3% fee · ~5s
                  </span>
                  <div className="text-[11px] text-white/45 mt-1 font-mono">
                    97% to creator
                  </div>
                </div>
              </div>

              <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-white/70">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-400" />
                  <span className="font-medium text-white">
                    {asset.creatorName}
                  </span>
                  <span className="text-white/45">· {asset.creatorLocation}</span>
                </span>
                <span className="font-mono text-[11px] text-white/45">
                  {asset.fileSizeKb} KB .glb
                </span>
              </div>
            </div>

            {/* Primary Human Checkout CTA */}
            <button
              disabled={busyMode !== null}
              onClick={() => runPurchase("human-demo")}
              className="w-full py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_10px_25px_rgba(37,99,235,0.35)]"
            >
              {busyMode === "human-demo" ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Settling on Stellar Testnet...
                </>
              ) : (
                <>
                  <Wallet className="w-4 h-4" />
                  Buy &amp; Download (${asset.priceUsd.toFixed(2)})
                </>
              )}
            </button>

            {/* Collapsible AI Agent Mode + Spend Guard Cap */}
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden">
              <button
                type="button"
                onClick={() => setAgentOpen((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-white/80 hover:bg-white/[0.04] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Bot className="w-3.5 h-3.5 text-emerald-400" />
                  Test as AI Agent (x402 + Spend Guard)
                </span>
                {agentOpen ? (
                  <ChevronUp className="w-4 h-4 text-white/45" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-white/45" />
                )}
              </button>

              {agentOpen && (
                <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-white/10">
                  <div>
                    <div className="flex items-center justify-between text-xs mb-2 mt-2">
                      <span className="flex items-center gap-1.5 text-white/75">
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                        Agent Budget Cap
                      </span>
                      <span
                        className={`font-mono font-semibold ${
                          maxBudgetUsd < asset.priceUsd
                            ? "text-amber-400"
                            : "text-blue-300"
                        }`}
                      >
                        Max ${maxBudgetUsd.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.02}
                      max={0.5}
                      step={0.01}
                      value={maxBudgetUsd}
                      onChange={(e) => setMaxBudgetUsd(Number(e.target.value))}
                      className="w-full inspector-slider"
                    />
                    <div className="flex justify-between text-[10px] font-mono text-white/40 mt-1">
                      <span>$0.02 (test block)</span>
                      <span>$0.25</span>
                      <span>$0.50</span>
                    </div>
                  </div>

                  <button
                    disabled={busyMode !== null}
                    onClick={() => runPurchase("ai-agent")}
                    className="w-full py-2.5 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 disabled:opacity-50 text-white font-medium text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    {busyMode === "ai-agent" ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        AI Agent negotiating HTTP 402...
                      </>
                    ) : (
                      <>
                        <Bot className="w-3.5 h-3.5 text-emerald-400" />
                        Simulate AI Agent Purchase
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Live x402 Protocol Terminal Trace */}
            {result && (
              <div className="rounded-2xl bg-black/55 border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-white/60">
                    x402 Settlement Trace
                  </span>
                  {result.success ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      SETTLED
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-400">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {result.blockedByBudget ? "GUARD BLOCKED" : "FAILED"}
                    </span>
                  )}
                </div>

                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {result.trace.map((step) => (
                    <div
                      key={step.step}
                      className="text-[11px] font-mono leading-relaxed border-l-2 pl-2.5 border-white/15"
                    >
                      <span
                        className={`font-semibold ${
                          step.status === "402"
                            ? "text-amber-300"
                            : step.status === "settled" ||
                              step.status === "success"
                            ? "text-emerald-400"
                            : step.status === "blocked"
                            ? "text-rose-400"
                            : "text-blue-300"
                        }`}
                      >
                        [{step.step}] {step.label}
                      </span>
                      <div className="text-white/60 break-all">{step.detail}</div>
                    </div>
                  ))}
                  {result.error && result.trace.length === 0 && (
                    <div className="text-[11px] font-mono text-rose-400">
                      {result.error}
                    </div>
                  )}
                </div>

                {result.success && (
                  <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                    {/* Clear On-Chain Route: Payer -> Creator */}
                    <div className="px-2.5 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-[10px] font-mono flex items-center justify-between gap-2">
                      <span className="text-white/50">ROUTE:</span>
                      <span className="text-white/90 truncate">
                        {shortAddr(result.payer)} →{" "}
                        <span className="text-emerald-300">
                          {shortAddr(result.payTo)}
                        </span>
                      </span>
                    </div>
                    {result.downloadUrl && (
                      <a
                        href={result.downloadUrl}
                        download={asset.filename}
                        className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-[#07130e] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download {asset.filename} (
                        {((result.downloadedBytes || 0) / 1024).toFixed(1)} KB)
                      </a>
                    )}
                    {result.explorerUrl && (
                      <a
                        href={result.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-1.5 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-blue-300 text-[11px] font-mono flex items-center justify-center gap-1.5 transition-colors"
                      >
                        Verify on Stellar Expert
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {tab === "view" && (
          <div className="space-y-4">
            <div>
              <label className="text-[11px] font-mono uppercase tracking-wider text-white/45 block mb-2">
                Studio Backdrop
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "studio-light", label: "Studio" },
                    { id: "warm-sand", label: "Sand" },
                    { id: "obsidian", label: "Obsidian" },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => onUpdateSettings({ backdrop: preset.id })}
                    className={`py-2 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                      settings.backdrop === preset.id
                        ? "bg-white text-[#111114] border-white"
                        : "bg-white/[0.05] text-white/70 border-white/10 hover:text-white"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3.5 pt-1">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-white/75">Spin Speed</span>
                  <span className="font-mono text-blue-300">
                    {settings.rotateSpeed.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={0.1}
                  value={settings.rotateSpeed}
                  onChange={(e) =>
                    onUpdateSettings({ rotateSpeed: Number(e.target.value) })
                  }
                  className="w-full inspector-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-white/75">Studio Exposure</span>
                  <span className="font-mono text-blue-300">
                    {settings.exposure.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.8}
                  step={0.05}
                  value={settings.exposure}
                  onChange={(e) =>
                    onUpdateSettings({ exposure: Number(e.target.value) })
                  }
                  className="w-full inspector-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-white/75">Cinematic Bloom</span>
                  <span className="font-mono text-blue-300">
                    {settings.bloomStrength.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.1}
                  step={0.05}
                  value={settings.bloomStrength}
                  onChange={(e) =>
                    onUpdateSettings({ bloomStrength: Number(e.target.value) })
                  }
                  className="w-full inspector-slider"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04] border border-white/10 cursor-pointer">
                <span className="text-xs text-white/80">
                  PBR Micro-Surface Detail
                </span>
                <input
                  type="checkbox"
                  checked={settings.pbrDetail}
                  onChange={(e) =>
                    onUpdateSettings({ pbrDetail: e.target.checked })
                  }
                  className="accent-blue-500 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04] border border-white/10 cursor-pointer">
                <span className="text-xs text-white/80">
                  Auto-Rotate Turntable
                </span>
                <input
                  type="checkbox"
                  checked={settings.autoRotate}
                  onChange={(e) =>
                    onUpdateSettings({ autoRotate: e.target.checked })
                  }
                  className="accent-blue-500 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04] border border-white/10 cursor-pointer">
                <span className="text-xs text-white/80">
                  Inspect Wireframe Mesh
                </span>
                <input
                  type="checkbox"
                  checked={settings.wireframe}
                  onChange={(e) =>
                    onUpdateSettings({ wireframe: e.target.checked })
                  }
                  className="accent-blue-500 w-4 h-4"
                />
              </label>
            </div>

            <button
              onClick={() =>
                onUpdateSettings({
                  autoRotate: true,
                  rotateSpeed: 1.0,
                  wireframe: false,
                  exposure: 1.08,
                  bloomStrength: 0.35,
                  pbrDetail: true,
                  backdrop: "studio-light",
                  resetNonce: settings.resetNonce + 1,
                })
              }
              className="w-full py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Studio Camera &amp; Lights
            </button>
          </div>
        )}

        {tab === "api" && (
          <div className="space-y-3">
            <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 text-xs space-y-1.5">
              <div className="text-white/50 font-mono text-[10px] uppercase">
                x402 Protected Endpoint
              </div>
              <div className="font-mono text-blue-300 break-all">
                GET {asset.x402DownloadEndpoint}
              </div>
              <div className="text-[11px] text-white/55">
                Payout Address:{" "}
                <span className="font-mono text-white/85">
                  {asset.creatorAddress.slice(0, 12)}...
                  {asset.creatorAddress.slice(-6)}
                </span>
              </div>
            </div>

            <pre className="p-3.5 rounded-xl bg-black/60 border border-white/10 text-[11px] font-mono text-emerald-300 overflow-x-auto leading-relaxed">
              {curlSnippet}
            </pre>

            <button
              onClick={copySnippet}
              className="w-full py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  Copied CLI Snippet!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy cURL &amp; AI Agent Command
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Footer: Active Wallet Mode & Live Balances */}
      <div className="px-5 py-3 bg-black/40 border-t border-white/10 space-y-1">
        <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-widest text-white/40">
          <span>
            {walletMode === "freighter" && freighterAddress
              ? `Freighter Connected (${shortAddr(freighterAddress)})`
              : `Demo Mode (${shortAddr(health?.wallets.buyer.publicKey)})`}
          </span>
          <span className="text-emerald-400">LIVE TESTNET</span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono text-white/65">
          <span>
            Buyer:{" "}
            {walletMode === "freighter" && freighterAddress
              ? `${freighterXlm} XLM`
              : `${health?.wallets.buyer.xlm || "..."} XLM`}
          </span>
          <span>Creator: {health?.wallets.creator.xlm || "..."} XLM</span>
        </div>
      </div>
    </aside>
  );
};
