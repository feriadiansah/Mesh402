import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  Bot,
  Box,
  CheckCircle2,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from "lucide-react";

interface LaunchReelProps {
  open: boolean;
  onClose: () => void;
}

const TOTAL_DURATION = 28; // 28-second kinetic launch promo

/**
 * Reusable live Three.js camera-swoop viewport for the Launch Reel.
 * Smoothly interpolates a cinematic dolly + orbital sweep over real CC0 photogrammetry GLBs.
 */
const ReelStage3D: React.FC<{
  modelUrl: string;
  backdropHex: number;
  progress: number; // 0..1 within this scene
  cameraMode: "camera-swoop" | "lantern-reveal";
}> = ({ modelUrl, backdropHex, progress, cameraMode }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const modeRef = useRef(cameraMode);
  modeRef.current = cameraMode;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(backdropHex);

    const camera = new THREE.PerspectiveCamera(
      34,
      el.clientWidth / el.clientHeight,
      0.05,
      100
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);

    // Photographic Softbox HDRI environment
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x282725);
    const addBox = (
      color: number,
      intensity: number,
      w: number,
      h: number,
      pos: [number, number, number],
      rot: [number, number, number]
    ) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(color).multiplyScalar(intensity),
          side: THREE.DoubleSide,
        })
      );
      m.position.set(...pos);
      m.rotation.set(...rot);
      envScene.add(m);
    };
    addBox(0xfffdf8, 5.0, 10, 7, [0, 7.5, 0], [Math.PI / 2, 0, 0]);
    addBox(0xfff4e0, 4.2, 6, 8, [9, 2.5, 4], [0, -Math.PI / 2.5, 0]);
    addBox(0xdbeafe, 3.0, 5, 8, [-9, 2, -2], [0, Math.PI / 2.2, 0]);
    addBox(0xfef3c7, 2.6, 8, 3.5, [0, 3.5, -9.5], [0, 0, 0]);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();
    scene.environment = envTex;

    scene.add(new THREE.HemisphereLight(0xfffdf8, 0xa8a29e, 0.6));
    const key = new THREE.DirectionalLight(0xfffaf0, 2.4);
    key.position.set(4.5, 6.5, 4.5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0003;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x93c5fd, 1.15);
    rim.position.set(-4.5, 3, -4);
    scene.add(rim);

    const floorY = -0.92;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.ShadowMaterial({ opacity: backdropHex < 0x444444 ? 0.6 : 0.3 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY;
    floor.receiveShadow = true;
    scene.add(floor);

    let modelGroup: THREE.Group | null = null;
    let targetY = -0.05;

    const loader = new GLTFLoader();
    loader.load(modelUrl, (gltf) => {
      const root = new THREE.Group();
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 2.05 / maxDim;
      model.scale.setScalar(scale);
      model.position.set(
        -center.x * scale,
        floorY - box.min.y * scale,
        -center.z * scale
      );
      targetY = floorY + size.y * scale * 0.48;

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      model.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.castShadow = true;
          c.receiveShadow = true;
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          for (const m of mats) {
            if (m instanceof THREE.MeshStandardMaterial) {
              m.envMapIntensity = 1.25;
              if (m.map) m.map.anisotropy = maxAniso;
              if (m.normalMap) m.normalMap.anisotropy = maxAniso;
            }
          }
        }
      });

      root.add(model);
      scene.add(root);
      modelGroup = root;
    });

    let raf = 0;
    const renderLoop = () => {
      raf = requestAnimationFrame(renderLoop);
      // Smooth ease-out-cubic curve for cinematic camera swoop
      const rawT = Math.max(0, Math.min(1, progressRef.current));
      const ease = 1 - Math.pow(1 - rawT, 3);

      if (modeRef.current === "camera-swoop") {
        const angle = -0.95 + ease * 1.65;
        const radius = 4.6 - ease * 1.65;
        const height = 2.4 - ease * 1.35;
        camera.position.set(
          Math.sin(angle) * radius,
          height,
          Math.cos(angle) * radius
        );
      } else {
        const angle = 0.65 - ease * 1.75;
        const radius = 3.9 - ease * 1.05;
        const height = 0.35 + ease * 1.25;
        camera.position.set(
          Math.sin(angle) * radius,
          height,
          Math.cos(angle) * radius
        );
      }

      if (modelGroup) {
        modelGroup.rotation.y = rawT * 0.35;
      }
      camera.lookAt(0, targetY, 0);
      renderer.render(scene, camera);
    };
    renderLoop();

    const ro = new ResizeObserver(() => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    });
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl, backdropHex]);

  return <div ref={hostRef} className="w-full h-full" />;
};

export const LaunchReel: React.FC<LaunchReelProps> = ({ open, onClose }) => {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hideHud, setHideHud] = useState(false);
  const lastFrameRef = useRef<number | null>(null);

  // Reset when opened
  useEffect(() => {
    if (open) {
      setTime(0);
      setPlaying(true);
      lastFrameRef.current = null;
    }
  }, [open]);

  // 60fps master playback timeline
  useEffect(() => {
    if (!open || !playing) {
      lastFrameRef.current = null;
      return;
    }
    let raf = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = (now - lastFrameRef.current) / 1000;
      lastFrameRef.current = now;
      setTime((prev) => {
        const next = prev + dt;
        if (next >= TOTAL_DURATION) {
          setPlaying(false);
          return TOTAL_DURATION;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open, playing]);

  // Keyboard shortcuts: Space (play/pause), R (replay), H (hide HUD for clean recording), Esc (close)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
      }
      if (e.key.toLowerCase() === "r") {
        setTime(0);
        setPlaying(true);
      }
      if (e.key.toLowerCase() === "h") {
        setHideHud((h) => !h);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  // Scene breakdown across 28 seconds
  const scene =
    time < 4.5
      ? 1
      : time < 11.0
      ? 2
      : time < 16.5
      ? 3
      : time < 22.5
      ? 4
      : 5;

  const s2Progress = Math.max(0, Math.min(1, (time - 4.5) / 6.5));
  const s3Progress = Math.max(0, Math.min(1, (time - 11.0) / 5.5));
  const s4Local = Math.max(0, time - 16.5);

  return (
    <div className="fixed inset-0 z-50 bg-[#0A0A0C] flex items-center justify-center overflow-hidden select-none">
      {/* 16:9 Broadcast Stage Frame */}
      <div className="relative w-full h-full max-w-[1600px] max-h-[900px] aspect-video overflow-hidden shadow-2xl">
        {/* ==================== SCENE 1 (0 - 4.5s): KINETIC HOOK ==================== */}
        {scene === 1 && (
          <div className="w-full h-full bg-[#E4DDD1] studio-dot-grid text-[#111114] flex flex-col items-center justify-center p-10 relative overflow-hidden">
            {/* Floating 3D-tilted pain-point cards popping around */}
            {time > 1.1 && (
              <div className="hidden md:block absolute top-14 left-16 reel-pop-left">
                <div className="px-5 py-3.5 rounded-2xl bg-white border border-black/10 shadow-2xl">
                  <div className="text-[10px] font-mono text-rose-600 uppercase font-semibold">
                    Legacy Marketplace
                  </div>
                  <div className="text-lg font-display font-bold mt-0.5">
                    -30% Platform Cut
                  </div>
                </div>
              </div>
            )}

            {time > 1.5 && (
              <div className="hidden md:block absolute top-20 right-16 reel-pop-right">
                <div className="px-5 py-3.5 rounded-2xl bg-[#121215] text-white border border-white/10 shadow-2xl">
                  <div className="text-[10px] font-mono text-amber-400 uppercase font-semibold">
                    Cross-Border PayPal
                  </div>
                  <div className="text-lg font-display font-bold mt-0.5">
                    -4.4% + FX + 14d Hold
                  </div>
                </div>
              </div>
            )}

            {time > 1.9 && (
              <div className="hidden md:block absolute bottom-20 left-24 reel-pop-left">
                <div className="px-5 py-3 rounded-2xl bg-white/95 border border-black/10 shadow-xl">
                  <div className="text-xs font-mono text-black/60">
                    AI Agents?{" "}
                    <span className="text-rose-600 font-semibold">
                      Blocked by credit cards.
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="text-center max-w-4xl space-y-5 relative z-10">
              <div className="reel-spring inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#121215] text-white text-xs font-mono">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                STELLAR HACKS: FULL ORBIT · 2026
              </div>

              <h1
                className="reel-spring text-5xl sm:text-7xl font-display font-bold tracking-tight leading-[1.03]"
                style={{ animationDelay: "0.12s" }}
              >
                Sell 3D assets globally.
                <br />
                <span className="text-[#2563EB]">
                  Stop losing 35% to fees.
                </span>
              </h1>

              {time > 2.2 && (
                <p
                  className="reel-spring text-lg sm:text-2xl font-medium text-black/65"
                  style={{ animationDelay: "0.05s" }}
                >
                  Meet <strong className="text-black">Mesh402</strong> — instant{" "}
                  <strong className="text-[#2563EB]">Stellar x402</strong>{" "}
                  micropayments in 5 seconds.
                </p>
              )}
            </div>
          </div>
        )}

        {/* ==================== SCENE 2 (4.5 - 11.0s): 3D CAMERA SWOOP + FLOATING POPUPS ==================== */}
        {scene === 2 && (
          <div className="w-full h-full relative bg-[#E4DDD1] studio-dot-grid reel-iris">
            <ReelStage3D
              modelUrl="/api/assets/vintage-slr-camera/preview"
              backdropHex={0xe4ddd1}
              progress={s2Progress}
              cameraMode="camera-swoop"
            />

            {/* Top-left editorial title */}
            <div className="pointer-events-none absolute top-10 left-10 z-20 reel-spring">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#121215] text-white text-xs font-mono mb-2">
                01 // PHOTOGRAMMETRY PBR .GLB
              </div>
              <h2 className="text-4xl sm:text-5xl font-display font-bold text-[#111114] tracking-tight">
                Inspect live in 3D.
              </h2>
              <p className="text-sm text-black/60 mt-1">
                Vintage SLR Film Camera · Raka Pratama · Depok, ID
              </p>
            </div>

            {/* 3D Floating Notification Popups (saas.wave signature!) */}
            {time > 6.0 && (
              <div className="absolute top-14 right-12 z-20 reel-pop-right">
                <div className="w-80 rounded-2xl bg-[#121215]/95 backdrop-blur-md text-white p-4 border border-white/15 shadow-[0_25px_60px_rgba(0,0,0,0.35)]">
                  <div className="flex items-center justify-between text-[11px] font-mono text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5" /> HTTP 402 PAYMENT REQUIRED
                    </span>
                    <span>$0.08</span>
                  </div>
                  <div className="text-xs font-mono text-white/75 mt-2">
                    GET /api/assets/vintage-slr-camera/download
                  </div>
                </div>
              </div>
            )}

            {time > 7.6 && (
              <div className="absolute bottom-16 right-14 z-20 reel-pop-right">
                <div className="w-80 rounded-2xl bg-emerald-500 text-[#051a10] p-4 shadow-[0_25px_60px_rgba(16,185,129,0.4)]">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    SETTLED ON STELLAR IN 5.0s
                  </div>
                  <div className="text-sm font-bold mt-1">
                    97% Paid Directly to Creator · .GLB Unlocked
                  </div>
                </div>
              </div>
            )}

            {time > 8.6 && (
              <div className="hidden md:block absolute bottom-16 left-12 z-20 reel-pop-left">
                <div className="px-4 py-3 rounded-2xl bg-white/95 border border-black/10 shadow-xl text-xs font-mono">
                  <span className="text-black/50">ROUTE: </span>
                  <span className="font-semibold">GABZR...VOQD</span> →{" "}
                  <span className="font-semibold text-emerald-700">
                    GC7RQ...I5BR
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== SCENE 3 (11.0 - 16.5s): OBSIDIAN DARK SHOWCASE ==================== */}
        {scene === 3 && (
          <div className="w-full h-full relative bg-[#111216] studio-dot-grid-dark reel-iris">
            <ReelStage3D
              modelUrl="/api/assets/brass-field-lantern/preview"
              backdropHex={0x111216}
              progress={s3Progress}
              cameraMode="lantern-reveal"
            />

            <div className="pointer-events-none absolute inset-y-0 left-10 sm:left-14 flex flex-col justify-center max-w-xl z-20 space-y-4">
              <span className="reel-spring inline-flex w-fit items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-blue-300 text-xs font-mono">
                <Bot className="w-3.5 h-3.5 text-emerald-400" />
                BUILT FOR HUMANS &amp; AI AGENTS
              </span>
              <h2
                className="reel-spring text-4xl sm:text-6xl font-display font-bold text-white tracking-tight leading-[1.05]"
                style={{ animationDelay: "0.1s" }}
              >
                Zero accounts.
                <br />
                Zero credit cards.
                <br />
                <span className="text-emerald-400">Pure HTTP 402.</span>
              </h2>
              {time > 13.0 && (
                <p className="reel-spring text-sm sm:text-base text-white/65 max-w-md">
                  Game studios, Blender scripts, and autonomous AI agents can
                  discover, verify budget limits, pay on Stellar, and download
                  commercial PBR <code className="font-mono">.glb</code> files
                  in one HTTP round-trip.
                </p>
              )}
            </div>

            {time > 13.6 && (
              <div className="hidden md:block absolute bottom-14 right-14 z-20 reel-pop-right">
                <div className="px-5 py-4 rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/15 text-white shadow-2xl space-y-1">
                  <div className="flex items-center gap-2 text-xs font-mono text-blue-300">
                    <ShieldCheck className="w-4 h-4" />
                    @x402/core SpendControls Active
                  </div>
                  <div className="text-xs text-white/65">
                    Auto-blocks over-budget AI purchases before signing.
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== SCENE 4 (16.5 - 22.5s): SPLIT-SCREEN PROTOCOL & ECONOMICS ==================== */}
        {scene === 4 && (
          <div className="w-full h-full bg-[#F5F4F0] studio-dot-grid text-[#111114] p-8 sm:p-14 flex flex-col justify-center">
            <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Left: Animated x402 Protocol Terminal Card */}
              <div className="lg:col-span-7 reel-pop-left">
                <div className="rounded-[26px] bg-[#121215] text-white p-6 sm:p-8 border border-white/10 shadow-[0_30px_70px_rgba(0,0,0,0.22)] space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="font-mono text-xs text-white/60">
                      LIVE STELLAR TESTNET x402 TRACE
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[11px] font-semibold">
                      PROTOCOL 30 · SOROBAN
                    </span>
                  </div>

                  <div className="space-y-3 font-mono text-xs sm:text-sm">
                    <div className="reel-spring text-blue-300">
                      [1] GET /api/assets/vintage-slr-camera/download
                    </div>
                    {s4Local > 0.7 && (
                      <div className="reel-spring text-amber-300">
                        [2] HTTP 402 Payment Required → 0.80 XLM ($0.08)
                      </div>
                    )}
                    {s4Local > 1.5 && (
                      <div className="reel-spring text-blue-200">
                        [3] SpendControls OK · SEP-43 Soroban Auth Signed
                      </div>
                    )}
                    {s4Local > 2.3 && (
                      <div className="reel-spring text-emerald-400">
                        [4] Settled On-Chain · Ledger #6479884 · Fee Sponsored
                      </div>
                    )}
                    {s4Local > 3.1 && (
                      <div className="reel-spring p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-semibold">
                        [5] HTTP 200 OK — 2.38 MB PBR .GLB Delivered ✓
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Emerging Market Creator Economics */}
              <div className="lg:col-span-5 space-y-4 reel-pop-right">
                <span className="text-xs font-mono uppercase tracking-widest text-[#2563EB] font-semibold">
                  DEPOK, ID → NEW YORK, US
                </span>
                <h2 className="text-3xl sm:text-4xl font-display font-bold tracking-tight">
                  Only a 3% flat fee.
                  <br />
                  Paid in 5 seconds.
                </h2>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="rounded-2xl bg-[#121215] text-white p-5 border border-emerald-400/30 shadow-xl">
                    <div className="text-[10px] font-mono text-emerald-400 uppercase">
                      Mesh402 ($10 sale)
                    </div>
                    <div className="text-3xl font-display font-bold mt-1">
                      $9.70
                    </div>
                    <div className="text-xs text-emerald-200/80 mt-1">
                      97% · ~5 seconds
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white text-[#111114] p-5 border border-black/10">
                    <div className="text-[10px] font-mono text-black/45 uppercase">
                      Web2 + PayPal
                    </div>
                    <div className="text-3xl font-display font-bold text-black/45 line-through mt-1">
                      $7.32
                    </div>
                    <div className="text-xs text-rose-600 mt-1">
                      -$2.38 · 14d hold
                    </div>
                  </div>
                </div>

                {/* Mini Folder-Tab Stack Preview */}
                <div className="flex items-center gap-2 pt-2 font-mono text-[11px]">
                  {["01 Camera", "02 Velvet Chair", "03 Lantern", "04 Register"].map(
                    (tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 rounded-lg bg-white border border-black/10 text-black/75 shadow-xs"
                      >
                        {tag}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== SCENE 5 (22.5 - 28.0s): MINIMALIST END CARD ==================== */}
        {scene === 5 && (
          <div className="w-full h-full bg-[#F5F4F0] studio-dot-grid text-[#111114] flex flex-col items-center justify-between p-12 reel-iris">
            <div className="text-xs font-mono tracking-widest uppercase text-black/45">
              STELLAR HACKS: FULL ORBIT
            </div>

            <div className="text-center space-y-5">
              <div className="reel-spring mx-auto w-20 h-20 rounded-3xl bg-[#111114] text-white flex items-center justify-center shadow-2xl reel-float">
                <Box className="w-10 h-10" />
              </div>
              <h1
                className="reel-spring text-6xl sm:text-7xl font-display font-bold tracking-tight"
                style={{ animationDelay: "0.1s" }}
              >
                Mesh402
              </h1>
              <p
                className="reel-spring text-lg sm:text-2xl text-black/65 font-medium"
                style={{ animationDelay: "0.2s" }}
              >
                Sell 3D models globally.{" "}
                <span className="text-[#2563EB] font-semibold">
                  Keep 97% in 5 seconds.
                </span>
              </p>
              <div
                className="reel-spring inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-black/10 font-mono text-xs shadow-sm"
                style={{ animationDelay: "0.3s" }}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                github.com/feriadiansah/Mesh402
              </div>
            </div>

            <div className="w-full max-w-4xl border-t border-black/10 pt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-black/55">
              <span>POWERED BY STELLAR x402</span>
              <span>3% FLAT FEE · PHOTOGRAMMETRY .GLB</span>
              <span>HUMANS &amp; AI AGENTS</span>
            </div>
          </div>
        )}

        {/* ==================== RECORDING / PLAYBACK HUD (Press 'H' to hide cleanly!) ==================== */}
        {!hideHud && (
          <>
            <button
              onClick={onClose}
              className="absolute top-4 right-4 z-40 p-2 rounded-full bg-black/70 hover:bg-black text-white border border-white/15 cursor-pointer"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-4 py-2 rounded-full bg-[#121215]/90 backdrop-blur-md text-white border border-white/15 shadow-2xl">
              <button
                onClick={() => {
                  if (time >= TOTAL_DURATION) setTime(0);
                  setPlaying((p) => !p);
                }}
                className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
                title="Play / Pause (Space)"
              >
                {playing ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>

              <button
                onClick={() => {
                  setTime(0);
                  setPlaying(true);
                }}
                className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
                title="Replay (R)"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {/* Progress Scrubber */}
              <input
                type="range"
                min={0}
                max={TOTAL_DURATION}
                step={0.1}
                value={time}
                onChange={(e) => setTime(Number(e.target.value))}
                className="w-36 sm:w-56 inspector-slider"
              />

              <span className="font-mono text-[11px] text-white/70 w-14 text-right">
                {time.toFixed(1)}s / {TOTAL_DURATION}s
              </span>

              <button
                onClick={() => setHideHud(true)}
                className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-mono flex items-center gap-1 cursor-pointer"
                title="Hide controls for clean screen recording (Press H again to show)"
              >
                <EyeOff className="w-3 h-3" />
                Clean Record (H)
              </button>
            </div>
          </>
        )}

        {/* Tiny unobtrusive restore button when HUD is hidden */}
        {hideHud && (
          <button
            onClick={() => setHideHud(false)}
            className="opacity-0 hover:opacity-100 transition-opacity absolute bottom-3 right-3 z-40 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-mono flex items-center gap-1 cursor-pointer"
          >
            <Eye className="w-3 h-3" /> Show HUD (H)
          </button>
        )}
      </div>
    </div>
  );
};
