import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { Asset3D, StageSettings } from "../types";

interface StudioStage3DProps {
  asset: Asset3D | null;
  assets: Asset3D[];
  onSelectAsset: (asset: Asset3D) => void;
  settings: StageSettings;
}

const BACKDROP_STYLES: Record<
  StageSettings["backdrop"],
  {
    bgClass: string;
    gridClass: string;
    textClass: string;
    floorOpacity: number;
    clearHex: number;
  }
> = {
  "studio-light": {
    bgClass: "bg-[#F5F4F0]",
    gridClass: "studio-dot-grid",
    textClass: "text-[#111114]",
    floorOpacity: 0.22,
    clearHex: 0xf5f4f0,
  },
  "warm-sand": {
    bgClass: "bg-[#EAE4D9]",
    gridClass: "studio-dot-grid",
    textClass: "text-[#1C1917]",
    floorOpacity: 0.26,
    clearHex: 0xeae4d9,
  },
  obsidian: {
    bgClass: "bg-[#0F1014]",
    gridClass: "studio-dot-grid-dark",
    textClass: "text-white",
    floorOpacity: 0.55,
    clearHex: 0x0f1014,
  },
};

/**
 * Builds a high-contrast photographic Studio Softbox HDRI environment
 * (overhead key softbox + cool cyan rim strip + warm amber bounce panel)
 * so chrome, visors, glass, and metallic PBR surfaces catch realistic reflections.
 */
function buildStudioSoftboxEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1e222b);

  // Soft gradient room shell
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(22, 16, 22),
    new THREE.MeshBasicMaterial({ color: 0x262a34, side: THREE.BackSide })
  );
  envScene.add(room);

  const addPanel = (
    color: number,
    intensity: number,
    w: number,
    h: number,
    pos: [number, number, number],
    rot: [number, number, number]
  ) => {
    const col = new THREE.Color(color).multiplyScalar(intensity);
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
    );
    panel.position.set(...pos);
    panel.rotation.set(...rot);
    envScene.add(panel);
  };

  // Overhead studio softbox (primary specular highlight)
  addPanel(0xffffff, 5.2, 9, 6, [0, 7.6, 0], [Math.PI / 2, 0, 0]);
  // Front-right key light strip
  addPanel(0xfff7ed, 4.4, 5, 8, [8.5, 2.5, 5], [0, -Math.PI / 2.6, 0]);
  // Left cool rim strip (sharp edge separation)
  addPanel(0xbfdbfe, 3.6, 4.5, 9, [-9, 2, -2], [0, Math.PI / 2.2, 0]);
  // Warm rear kicker strip
  addPanel(0xfde68a, 2.4, 7, 3, [0, 3.5, -9.5], [0, 0, 0]);
  // Subtle floor bounce
  addPanel(0x9ca3af, 0.9, 14, 14, [0, -7.5, 0], [-Math.PI / 2, 0, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

/**
 * Generates a tileable procedural micro-surface PBR map (brushed grain + subtle edge wear)
 * applied to untextured materials so procedural GLBs feel tactile rather than flat plastic.
 */
function createProceduralMicroPBRTexture(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;

  // Deterministic pseudo-random helper for crisp repeatable micro-grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;
  const bImg = bCtx.createImageData(size, size);

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d")!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    // Subtle directional brushed streak per row
    const streak = (rand() - 0.5) * 18;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const micro = (rand() - 0.5) * 28;
      const bumpVal = Math.max(0, Math.min(255, Math.round(128 + streak * 0.55 + micro)));
      bImg.data[idx] = bumpVal;
      bImg.data[idx + 1] = bumpVal;
      bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;

      // Subtle roughness variation for realistic surface light breakup
      const roughVal = Math.max(150, Math.min(245, Math.round(205 + streak + micro * 0.7)));
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 4);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 4);

  return { bumpMap, roughnessMap };
}

export const StudioStage3D: React.FC<StudioStage3DProps> = ({
  asset,
  assets,
  onSelectAsset,
  settings,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const bloomPassRef = useRef<UnrealBloomPass | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelRootRef = useRef<THREE.Group | null>(null);
  const shadowMatRef = useRef<THREE.ShadowMaterial | null>(null);
  const plinthRingMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const microMapsRef = useRef<{
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const applyPbrDetail = (root: THREE.Object3D | null, enabled: boolean) => {
    if (!root || !microMapsRef.current) return;
    const { bumpMap, roughnessMap } = microMapsRef.current;
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const rawMat of mats) {
        if (!(rawMat instanceof THREE.MeshStandardMaterial)) continue;
        // Never overwrite native normal/roughness textures from external high-poly GLBs!
        if (!rawMat.userData.__hasNativeMapsChecked) {
          rawMat.userData.__hasNativeMapsChecked = true;
          rawMat.userData.__hasNativeBump = Boolean(rawMat.normalMap || rawMat.bumpMap);
          rawMat.userData.__hasNativeRough = Boolean(rawMat.roughnessMap);
        }
        if (!rawMat.userData.__hasNativeBump) {
          rawMat.bumpMap = enabled ? bumpMap : null;
          rawMat.bumpScale = enabled ? 0.012 : 0;
        }
        if (!rawMat.userData.__hasNativeRough) {
          rawMat.roughnessMap = enabled ? roughnessMap : null;
        }
        rawMat.envMapIntensity = enabled ? 1.35 : 0.95;
        rawMat.needsUpdate = true;
      }
    });
  };

  // Initialize Three.js Studio Stage + Softbox HDRI + EffectComposer once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(
      BACKDROP_STYLES[settingsRef.current.backdrop].clearHex
    );
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / container.clientHeight,
      0.05,
      100
    );
    camera.position.set(2.45, 1.45, 3.15);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = settingsRef.current.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 1) Photographic Studio Softbox HDRI reflections
    const envTex = buildStudioSoftboxEnv(renderer);
    scene.environment = envTex;

    // 2) Micro-detail procedural PBR textures
    microMapsRef.current = createProceduralMicroPBRTexture();

    // 3) 3-Point Studio Lighting + High-Res 2048px Soft Shadows
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffcf5, 2.35);
    keyLight.position.set(4.2, 6.4, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -3.2;
    keyLight.shadow.camera.right = 3.2;
    keyLight.shadow.camera.top = 3.2;
    keyLight.shadow.camera.bottom = -3.2;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.35);
    rimLight.position.set(-4.5, 3.2, -4.0);
    scene.add(rimLight);

    const warmFill = new THREE.PointLight(0xfed7aa, 0.9, 12);
    warmFill.position.set(2.5, -0.4, 3.5);
    scene.add(warmFill);

    // 4) Grounded Contact Shadow Plane + Subtle Studio Turntable Ring
    const shadowMat = new THREE.ShadowMaterial({
      opacity: BACKDROP_STYLES[settingsRef.current.backdrop].floorOpacity,
    });
    shadowMatRef.current = shadowMat;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), shadowMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.14;
    floor.receiveShadow = true;
    scene.add(floor);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
    });
    plinthRingMatRef.current = ringMat;
    const plinthRing = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.21, 72), ringMat);
    plinthRing.rotation.x = -Math.PI / 2;
    plinthRing.position.y = -1.135;
    scene.add(plinthRing);

    // 5) Post-Processing Pipeline (RenderPass -> UnrealBloomPass -> OutputPass)
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      settingsRef.current.bloomStrength,
      0.55,
      0.86 // High threshold so only emissives & hot speculars bloom cleanly!
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    composerRef.current = composer;
    bloomPassRef.current = bloomPass;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 1.65;
    controls.maxDistance = 7.2;
    controls.target.set(0, 0, 0);
    controlsRef.current = controls;

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = clock.getDelta();
      if (modelRootRef.current && settingsRef.current.autoRotate) {
        modelRootRef.current.rotation.y +=
          dt * settingsRef.current.rotateSpeed * 0.55;
      }
      controls.update();
      composer.render();
    };
    animate();

    const handleResize = () => {
      if (!container || !rendererRef.current || !cameraRef.current || !composerRef.current)
        return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
      composerRef.current.setSize(w, h);
      if (bloomPassRef.current) {
        bloomPassRef.current.setSize(w, h);
      }
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      composer.dispose();
      envTex.dispose();
      microMapsRef.current?.bumpMap.dispose();
      microMapsRef.current?.roughnessMap.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Load GLB whenever active asset changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !asset) return;

    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    if (modelRootRef.current) {
      scene.remove(modelRootRef.current);
      modelRootRef.current = null;
    }

    const loader = new GLTFLoader();
    loader.load(
      asset.previewUrl,
      (gltf) => {
        if (cancelled) return;
        const root = new THREE.Group();
        const model = gltf.scene;

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.08 / maxDim;
        model.scale.setScalar(scale);
        model.position.set(
          -center.x * scale,
          -center.y * scale,
          -center.z * scale
        );

        model.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            const mats = Array.isArray(child.material)
              ? child.material
              : [child.material];
            for (const m of mats) {
              if (m && "wireframe" in m) {
                (m as THREE.MeshStandardMaterial).wireframe =
                  settingsRef.current.wireframe;
              }
            }
          }
        });

        applyPbrDetail(model, settingsRef.current.pbrDetail);

        root.add(model);
        scene.add(root);
        modelRootRef.current = root;
        setLoading(false);
      },
      undefined,
      (err) => {
        if (cancelled) return;
        console.error("GLB load error:", err);
        setLoadError("Failed to render 3D preview.");
        setLoading(false);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [asset?.id, asset?.previewUrl]);

  // Sync interactive studio controls (wireframe, exposure, backdrop, bloom, PBR detail)
  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.toneMappingExposure = settings.exposure;
    }
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(
        BACKDROP_STYLES[settings.backdrop].clearHex
      );
    }
    if (shadowMatRef.current) {
      shadowMatRef.current.opacity =
        BACKDROP_STYLES[settings.backdrop].floorOpacity;
    }
    if (plinthRingMatRef.current) {
      plinthRingMatRef.current.opacity =
        settings.backdrop === "obsidian" ? 0.32 : 0.16;
    }
    if (bloomPassRef.current) {
      bloomPassRef.current.strength = settings.bloomStrength;
    }
    if (modelRootRef.current) {
      modelRootRef.current.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];
          for (const m of mats) {
            if (m && "wireframe" in m) {
              (m as THREE.MeshStandardMaterial).wireframe = settings.wireframe;
            }
          }
        }
      });
      applyPbrDetail(modelRootRef.current, settings.pbrDetail);
    }
  }, [
    settings.wireframe,
    settings.exposure,
    settings.backdrop,
    settings.bloomStrength,
    settings.pbrDetail,
  ]);

  useEffect(() => {
    if (settings.resetNonce > 0 && cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(2.45, 1.45, 3.15);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [settings.resetNonce]);

  const theme = BACKDROP_STYLES[settings.backdrop];

  return (
    <div
      className={`relative w-full h-full min-h-[540px] lg:min-h-[640px] rounded-[28px] overflow-hidden border border-black/10 transition-colors duration-300 ${theme.bgClass} ${theme.gridClass}`}
    >
      {/* Top-Left Stage Chrome */}
      <div className="pointer-events-none absolute top-6 left-6 z-10 flex flex-col gap-1">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium bg-[#121215] text-white shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            STAGE // {asset?.indexLabel || "01"}
          </span>
          <span className={`text-xs font-mono opacity-65 ${theme.textClass}`}>
            {asset?.polygons} · {asset?.fileSizeKb} KB .GLB · HDRI + Bloom
          </span>
        </div>
        <h2
          className={`text-2xl sm:text-3xl font-bold tracking-tight mt-1 ${theme.textClass}`}
        >
          {asset?.title || "Loading 3D Stage..."}
        </h2>
        <p className={`text-xs opacity-60 ${theme.textClass}`}>
          Drag to orbit 360° · Scroll to zoom · Free preview before x402 unlock
        </p>
      </div>

      {/* Far-Left Vertical Dot Rail */}
      <div className="absolute left-5 top-1/2 -translate-y-1/2 z-10 hidden sm:flex flex-col gap-2.5">
        {assets.slice(0, 6).map((item) => {
          const active = item.id === asset?.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectAsset(item)}
              title={`${item.indexLabel} · ${item.title}`}
              className="group flex items-center gap-2 transition-all cursor-pointer"
            >
              <span
                className={`block rounded-full transition-all ${
                  active
                    ? "w-2.5 h-7 bg-[#2563EB] shadow-[0_0_12px_rgba(37,99,235,0.55)]"
                    : settings.backdrop === "obsidian"
                    ? "w-2 h-2 bg-white/30 group-hover:bg-white/70"
                    : "w-2 h-2 bg-black/25 group-hover:bg-black/60"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Three.js Interactive WebGL Canvas */}
      <div
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {loading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="px-4 py-2 rounded-full bg-[#121215]/90 text-white text-xs font-mono flex items-center gap-2 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
            Loading PBR .glb mesh...
          </div>
        </div>
      )}
      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-mono">
            {loadError}
          </div>
        </div>
      )}

      {/* Bottom Compact Asset Switcher Pill Strip */}
      <div className="absolute bottom-5 left-5 right-5 z-10 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5 p-1.5 rounded-full bg-[#121215]/90 backdrop-blur-md border border-white/10 shadow-xl overflow-x-auto max-w-full">
          {assets.slice(0, 5).map((item) => {
            const active = item.id === asset?.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectAsset(item)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? "bg-white text-[#111114] shadow-sm"
                    : "text-white/70 hover:text-white hover:bg-white/10"
                }`}
              >
                <span className="font-mono text-[10px] opacity-60">
                  {item.indexLabel}
                </span>
                <span>{item.title.split(" ").slice(0, 2).join(" ")}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/85 backdrop-blur border border-black/10 text-[11px] font-mono text-[#111114]">
          <span>By {asset?.creatorName}</span>
          <span className="opacity-40">•</span>
          <span className="font-semibold text-[#2563EB]">
            {asset?.creatorLocation}
          </span>
        </div>
      </div>
    </div>
  );
};
