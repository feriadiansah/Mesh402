import React, { useState } from "react";
import {
  Bot,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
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
  settings: StageSettings;
  onUpdateSettings: (patch: Partial<StageSettings>) => void;
  onPurchaseCompleted: () => void;
}

export const FloatingInspector: React.FC<FloatingInspectorProps> = ({
  asset,
  health,
  settings,
  onUpdateSettings,
  onPurchaseCompleted,
}) => {
  const [tab, setTab] = useState<"x402" | "stage" | "api">("x402");
  const [maxBudgetUsd, setMaxBudgetUsd] = useState<number>(0.25);
  const [busyMode, setBusyMode] = useState<"human-demo" | "ai-agent" | null>(null);
  const [result, setResult] = useState<PurchaseResponse | null>(null);
  const [copied, setCopied] = useState(false);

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
      const res = await fetch("/api/demo/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId: asset.id,
          mode,
          maxBudgetUsd,
        }),
      });
      const data = (await res.json()) as PurchaseResponse;
      setResult(data);
      if (data.success) {
        onPurchaseCompleted();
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

        {/* Inspector Tab Switcher (Presets-style pills) */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.06] mt-4">
          <button
            onClick={() => setTab("x402")}
            className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              tab === "x402"
                ? "bg-[#2563EB] text-white shadow-sm"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            x402 Pay
          </button>
          <button
            onClick={() => setTab("stage")}
            className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              tab === "stage"
                ? "bg-[#2563EB] text-white shadow-sm"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Stage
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
            Agent API
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div className="p-5 flex-1 flex flex-col gap-4 overflow-y-auto">
        {tab === "x402" && (
          <>
            {/* Price + Creator Payout Card */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
              <div className="flex items-end justify-between">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                    Instant x402 Price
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
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-mono">
                    97% to Creator
                  </span>
                  <div className="text-[11px] text-white/45 mt-1 font-mono">
                    ~5s final · &lt;Rp1 fee
                  </div>
                </div>
              </div>

              {/* Creator vs Web2 Comparison Bar */}
              <div className="mt-3 pt-3 border-t border-white/10 space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-white/65">
                    {asset.creatorName} ({asset.creatorLocation}) keeps:
                  </span>
                  <span className="font-mono font-semibold text-emerald-400">
                    ${asset.fees.mesh402.creatorNetUsd.toFixed(3)} (97%)
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-emerald-400 rounded-full" style={{ width: "97%" }} />
                </div>
                <div className="flex items-center justify-between text-white/45">
                  <span>Web2 + PayPal (Depok ↔ US):</span>
                  <span className="font-mono line-through">
                    ${asset.fees.web2.creatorNetUsd.toFixed(2)} ({asset.fees.web2.creatorPct}% · 14d)
                  </span>
                </div>
              </div>
            </div>

            {/* Spend Controls Slider (native @x402/core SpendControls!) */}
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="flex items-center gap-1.5 text-white/80 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                  x402 Spend Guard Cap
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
              <div className="flex justify-between text-[10px] font-mono text-white/40 mt-1.5">
                <span>$0.02 (test block)</span>
                <span>$0.25</span>
                <span>$0.50</span>
              </div>
            </div>

            {/* Dual Action CTAs: Human Checkout & Autonomous AI Agent */}
            <div className="grid grid-cols-1 gap-2.5">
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
                    Buy &amp; Unlock GLB (${asset.priceUsd.toFixed(2)} via x402)
                  </>
                )}
              </button>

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
                    Run Autonomous AI Agent Purchase
                  </>
                )}
              </button>
            </div>

            {/* Live x402 Protocol Terminal Trace */}
            {result && (
              <div className="rounded-2xl bg-black/55 border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-white/60">
                    Live x402 Protocol Trace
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

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {result.trace.map((step) => (
                    <div
                      key={step.step}
                      className="text-[11px] font-mono leading-relaxed border-l-2 pl-2.5 border-white/15"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`font-semibold ${
                            step.status === "402"
                              ? "text-amber-300"
                              : step.status === "settled" || step.status === "success"
                              ? "text-emerald-400"
                              : step.status === "blocked"
                              ? "text-rose-400"
                              : "text-blue-300"
                          }`}
                        >
                          [{step.step}] {step.label}
                        </span>
                      </div>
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
                    {result.downloadUrl && (
                      <a
                        href={result.downloadUrl}
                        download={asset.filename}
                        className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-[#07130e] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download {asset.filename} ({((result.downloadedBytes || 0) / 1024).toFixed(1)} KB)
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

        {tab === "stage" && (
          <div className="space-y-4">
            {/* Backdrop Preset Pills */}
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

            {/* Sliders */}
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
            </div>

            {/* Toggles */}
            <div className="space-y-2.5 pt-1">
              <label className="flex items-center justify-between p-3 rounded-xl bg-white/[0.04] border border-white/10 cursor-pointer">
                <span className="text-xs text-white/80">Auto-Rotate Turntable</span>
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
                <span className="text-xs text-white/80">Inspect Wireframe Mesh</span>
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
                  exposure: 1.1,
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
                  {asset.creatorAddress.slice(0, 12)}...{asset.creatorAddress.slice(-6)}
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

      {/* Footer Wallet Telemetry */}
      <div className="px-5 py-3 bg-black/40 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-white/50">
        <span>Buyer Testnet: {health?.wallets.buyer.xlm || "..."} XLM</span>
        <span>Creator: {health?.wallets.creator.xlm || "..."} XLM</span>
      </div>
    </aside>
  );
};
