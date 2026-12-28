import React, { useState } from "react";
import { Loader2, UploadCloud, X } from "lucide-react";
import type { Asset3D } from "../types";

interface UploadModalProps {
  open: boolean;
  defaultCreatorAddress: string;
  onClose: () => void;
  onUploaded: (asset: Asset3D) => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({
  open,
  defaultCreatorAddress,
  onClose,
  onUploaded,
}) => {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Asset3D["category"]>("Props");
  const [priceUsd, setPriceUsd] = useState("0.07");
  const [description, setDescription] = useState("");
  const [creatorName, setCreatorName] = useState("Indie Creator");
  const [creatorLocation, setCreatorLocation] = useState("Depok, ID");
  const [creatorAddress, setCreatorAddress] = useState(defaultCreatorAddress);

  React.useEffect(() => {
    if (defaultCreatorAddress) {
      setCreatorAddress(defaultCreatorAddress);
    }
  }, [defaultCreatorAddress]);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please select a .glb or .gltf file.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("model", file);
      form.append("title", title);
      form.append("category", category);
      form.append("priceUsd", priceUsd);
      form.append("description", description);
      form.append("creatorName", creatorName);
      form.append("creatorLocation", creatorLocation);
      form.append("creatorAddress", creatorAddress || defaultCreatorAddress);

      const res = await fetch("/api/assets", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Upload failed");
      }
      onUploaded(data.asset);
      onClose();
      setTitle("");
      setDescription("");
      setFile(null);
    } catch (err: any) {
      setError(err?.message || "Upload failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-[28px] bg-[#121215] text-white border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-blue-400">
              Creator Publishing
            </span>
            <h3 className="text-lg font-bold">List a 3D .GLB Asset with x402</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/60 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {/* File Drop */}
          <label className="block border-2 border-dashed border-white/15 hover:border-blue-400/60 rounded-2xl p-5 text-center cursor-pointer transition-colors bg-white/[0.02]">
            <UploadCloud className="w-7 h-7 mx-auto text-blue-400 mb-2" />
            <div className="font-medium text-white">
              {file ? file.name : "Click to choose a .glb 3D model (max 25 MB)"}
            </div>
            <div className="text-[11px] text-white/45 mt-0.5">
              Immediately rendered in 3D Stage &amp; monetized via Stellar x402
            </div>
            <input
              type="file"
              accept=".glb,.gltf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-white/60 mb-1">Asset Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Hijab Stylist Avatar"
                className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-white/60 mb-1">Price (USD)</label>
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                max="50"
                value={priceUsd}
                onChange={(e) => setPriceUsd(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 focus:outline-none focus:border-blue-500 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-white/60 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Asset3D["category"])}
                className="w-full px-3 py-2 rounded-xl bg-[#1b1b20] border border-white/10 focus:outline-none focus:border-blue-500"
              >
                <option value="Characters">Characters</option>
                <option value="Sci-Fi">Sci-Fi</option>
                <option value="Furniture">Furniture</option>
                <option value="Props">Props</option>
                <option value="Wearables">Wearables</option>
              </select>
            </div>
            <div>
              <label className="block text-white/60 mb-1">Creator Name</label>
              <input
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-white/60 mb-1">City / Country</label>
              <input
                value={creatorLocation}
                onChange={(e) => setCreatorLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-white/60 mb-1">
              Stellar Payout Address (`G...` — receives instant x402 payments)
            </label>
            <input
              value={creatorAddress}
              onChange={(e) => setCreatorAddress(e.target.value)}
              placeholder={defaultCreatorAddress}
              className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 focus:outline-none focus:border-blue-500 font-mono text-[11px]"
            />
          </div>

          <div>
            <label className="block text-white/60 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Topology, PBR materials, rigging compatibility..."
              className="w-full px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 focus:outline-none focus:border-blue-500"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 font-mono text-[11px]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Publishing to Mesh402...
              </>
            ) : (
              "Publish & Activate x402 Paywall"
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
