import React, { useState } from "react";
import { ArrowUpRight, Box, MapPin, Search, Sparkles } from "lucide-react";
import type { Asset3D } from "../types";

interface FolderCatalogProps {
  assets: Asset3D[];
  activeAssetId: string | null;
  onSelectAsset: (asset: Asset3D) => void;
  onOpenUpload: () => void;
}

const CATEGORIES = ["All", "Sci-Fi", "Characters", "Furniture", "Props", "Wearables"] as const;

const THEME_STYLES: Record<
  Asset3D["cardTheme"],
  {
    tabBg: string;
    cardBg: string;
    text: string;
    muted: string;
    badge: string;
    gradient: string;
  }
> = {
  indigo: {
    tabBg: "bg-[#172554] text-white",
    cardBg: "bg-[#172554] text-white border-[#1E3A8A]",
    text: "text-white",
    muted: "text-blue-200/75",
    badge: "bg-white/10 text-blue-100",
    gradient: "from-blue-400/30 via-indigo-500/10 to-transparent",
  },
  coral: {
    tabBg: "bg-white text-[#111114]",
    cardBg: "bg-white text-[#111114] border-black/10",
    text: "text-[#111114]",
    muted: "text-black/55",
    badge: "bg-orange-500/10 text-orange-700",
    gradient: "from-orange-500/25 via-rose-400/15 to-transparent",
  },
  obsidian: {
    tabBg: "bg-[#141418] text-white",
    cardBg: "bg-[#141418] text-white border-white/10",
    text: "text-white",
    muted: "text-white/55",
    badge: "bg-white/10 text-white/90",
    gradient: "from-sky-400/25 via-blue-600/10 to-transparent",
  },
  emerald: {
    tabBg: "bg-[#064E3B] text-white",
    cardBg: "bg-[#064E3B] text-white border-emerald-700/60",
    text: "text-white",
    muted: "text-emerald-100/70",
    badge: "bg-white/10 text-emerald-100",
    gradient: "from-emerald-300/30 via-teal-500/10 to-transparent",
  },
  cobalt: {
    tabBg: "bg-[#1E1B4B] text-white",
    cardBg: "bg-[#1E1B4B] text-white border-indigo-800/70",
    text: "text-white",
    muted: "text-indigo-200/70",
    badge: "bg-rose-500/20 text-rose-200",
    gradient: "from-rose-500/30 via-indigo-500/15 to-transparent",
  },
};

export const FolderCatalog: React.FC<FolderCatalogProps> = ({
  assets,
  activeAssetId,
  onSelectAsset,
  onOpenUpload,
}) => {
  const [category, setCategory] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [calcPrice, setCalcPrice] = useState<number>(10);

  const filtered = assets.filter((a) => {
    const matchCat = category === "All" || a.category === category;
    const q = search.toLowerCase().trim();
    const matchQ =
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.creatorName.toLowerCase().includes(q) ||
      a.creatorLocation.toLowerCase().includes(q) ||
      a.tags.some((t) => t.toLowerCase().includes(q));
    return matchCat && matchQ;
  });

  // Live creator fee calculator (Depok -> US scenario)
  const stellarNet = calcPrice * 0.97;
  const web2Fee = Math.min(calcPrice, calcPrice * 0.208 + 0.6);
  const web2Net = Math.max(0, calcPrice - web2Fee);
  const saved = Math.max(0, stellarNet - web2Net);

  return (
    <section id="catalog" className="space-y-10">
      {/* Header + Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[#2563EB] font-semibold">
            02 // CURATED 3D CATALOG
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-1">
            Folder-Indexed 3D Assets
          </h2>
          <p className="text-sm text-black/60 mt-1 max-w-xl">
            Every asset is a real downloadable <code className="font-mono text-xs bg-black/5 px-1.5 py-0.5 rounded">.glb</code> file gated by Stellar <code className="font-mono text-xs bg-black/5 px-1.5 py-0.5 rounded">x402</code>. Click any folder card to load it onto the 3D Stage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-black/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search models or cities..."
              className="pl-9 pr-3 py-2 rounded-full bg-white border border-black/10 text-xs focus:outline-none focus:border-[#2563EB] w-56"
            />
          </div>
          <button
            onClick={onOpenUpload}
            className="px-4 py-2 rounded-full bg-[#111114] hover:bg-[#2563EB] text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            List Your .GLB
          </button>
        </div>
      </div>

      {/* Category Pill Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap border ${
              category === cat
                ? "bg-[#111114] text-white border-[#111114]"
                : "bg-white text-black/70 border-black/10 hover:border-black/30"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Folder-Tab Cards Grid (inspired by @Ethanm876 top-left Card/Folder editorial style) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item) => {
          const style = THEME_STYLES[item.cardTheme] || THEME_STYLES.indigo;
          const isActive = item.id === activeAssetId;
          return (
            <div
              key={item.id}
              onClick={() => {
                onSelectAsset(item);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="group cursor-pointer flex flex-col"
            >
              {/* Notched Folder Tab Top */}
              <div className="flex items-end">
                <div
                  className={`px-4 pt-2 pb-1.5 folder-tab-notch font-mono text-xs font-bold tracking-wider flex items-center gap-2 border-t border-l border-r ${
                    item.cardTheme === "coral"
                      ? "border-black/10"
                      : "border-white/10"
                  } ${style.tabBg}`}
                >
                  <span>{item.indexLabel}</span>
                  <span className="opacity-50">/</span>
                  <span className="text-[10px] uppercase opacity-80">
                    {item.category}
                  </span>
                </div>
                {isActive && (
                  <span className="ml-2 mb-1.5 px-2 py-0.5 rounded-full bg-[#2563EB] text-white font-mono text-[10px] font-semibold">
                    ON STAGE
                  </span>
                )}
              </div>

              {/* Main Card Body */}
              <div
                className={`relative rounded-b-[22px] rounded-tr-[22px] border p-6 flex-1 flex flex-col justify-between overflow-hidden transition-all duration-300 group-hover:-translate-y-1 shadow-sm group-hover:shadow-xl ${
                  style.cardBg
                } ${isActive ? "ring-2 ring-[#2563EB] ring-offset-2 ring-offset-[#F5F4F0]" : ""}`}
              >
                {/* Decorative top-right gradient sheen */}
                <div
                  className={`pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full bg-gradient-to-br blur-2xl ${style.gradient}`}
                />

                <div className="relative z-10">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-display text-4xl font-bold tracking-tighter opacity-90">
                      {item.indexLabel}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full font-mono text-xs font-semibold ${style.badge}`}
                    >
                      ${item.priceUsd.toFixed(2)}
                    </span>
                  </div>

                  <h3 className={`text-xl font-bold tracking-tight mt-5 ${style.text}`}>
                    {item.title}
                  </h3>
                  <p className={`text-xs mt-1.5 line-clamp-2 leading-relaxed ${style.muted}`}>
                    {item.description}
                  </p>
                </div>

                <div className="relative z-10 mt-6 pt-4 border-t border-current/10 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 opacity-65" />
                    <span className="font-medium">{item.creatorName}</span>
                    <span className={`text-[11px] ${style.muted}`}>
                      · {item.creatorLocation}
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold group-hover:translate-x-0.5 transition-transform">
                    <Box className="w-3.5 h-3.5" />
                    Inspect
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Emerging-Market Payout Calculator Strip */}
      <div className="rounded-[28px] bg-[#121215] text-white p-6 sm:p-8 border border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 space-y-2">
          <span className="text-[11px] font-mono uppercase tracking-widest text-emerald-400">
            WHY STELLAR x402 // EMERGING MARKET CREATORS
          </span>
          <h3 className="text-2xl font-bold tracking-tight">
            Depok, ID → Buyer in New York
          </h3>
          <p className="text-xs text-white/60 leading-relaxed">
            Traditional 3D marketplaces + PayPal eat 25%–40% in platform, card, and FX fees and hold payouts for 14 days. Slide the price to see why creators switch to Mesh402.
          </p>

          <div className="pt-3">
            <div className="flex justify-between text-xs font-mono mb-2">
              <span className="text-white/70">Asset Sale Price</span>
              <span className="text-blue-300 font-bold text-sm">
                ${calcPrice.toFixed(2)} USD
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={50}
              step={0.5}
              value={calcPrice}
              onChange={(e) => setCalcPrice(Number(e.target.value))}
              className="w-full inspector-slider"
            />
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/30 p-5">
            <div className="text-[11px] font-mono text-emerald-300 uppercase">
              Mesh402 (Stellar x402)
            </div>
            <div className="text-3xl font-bold font-display text-white mt-1">
              ${stellarNet.toFixed(2)}
            </div>
            <div className="text-xs text-emerald-200/80 mt-1">
              Creator keeps <strong>97%</strong> · Settled in <strong>~5 seconds</strong>
            </div>
            <div className="text-[11px] font-mono text-white/50 mt-3">
              Network fee &lt; $0.00001 · Zero PayPal FX loss
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5">
            <div className="text-[11px] font-mono text-white/50 uppercase">
              Web2 Marketplace + PayPal
            </div>
            <div className="text-3xl font-bold font-display text-white/75 mt-1">
              ${web2Net.toFixed(2)}
            </div>
            <div className="text-xs text-rose-300/90 mt-1">
              Creator loses <strong>${saved.toFixed(2)}</strong> extra per sale
            </div>
            <div className="text-[11px] font-mono text-white/45 mt-3">
              10% platform + card + 4.4% PayPal + FX · 7–14d hold
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
