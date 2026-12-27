import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Asset3D, StageSettings } from "../types";

interface StudioStage3DProps {
  asset: Asset3D | null;
  assets: Asset3D[];
  onSelectAsset: (asset: Asset3D) => void;
  settings: StageSettings;
}

const BACKDROP_STYLES: Record<
  StageSettings["backdrop"],
  { bgClass: string; gridClass: string; textClass: string; floorOpacity: number }
> = {
  "studio-light": {
    bgClass: "bg-[#F5F4F0]",
    gridClass: "studio-dot-grid",
    textClass: "text-[#111114]",
    floorOpacity: 0.16,
  },
  "warm-sand": {
    bgClass: "bg-[#EAE4D9]",
    gridClass: "studio-dot-grid",
    textClass: "text-[#1C1917]",
    floorOpacity: 0.2,
  },
  obsidian: {
    bgClass: "bg-[#0F1014]",
    gridClass: "studio-dot-grid-dark",
    textClass: "text-white",
    floorOpacity: 0.45,
  },
};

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
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelRootRef = useRef<THREE.Group | null>(null);
  const shadowMatRef = useRef<THREE.ShadowMaterial | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Initialize Three.js Studio Stage once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / container.clientHeight,
      0.05,
      100
    );
    camera.position.set(2.4, 1.5, 3.1);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = settingsRef.current.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Studio IBL environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    // Key + Rim + Fill studio lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd8d5ce, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4, 6, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.1);
    rimLight.position.set(-4, 3, -4);
    scene.add(rimLight);

    // Subtle soft studio contact shadow receiver
    const shadowMat = new THREE.ShadowMaterial({
      opacity: BACKDROP_STYLES[settingsRef.current.backdrop].floorOpacity,
    });
    shadowMatRef.current = shadowMat;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), shadowMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.18;
    floor.receiveShadow = true;
    scene.add(floor);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.6;
    controls.maxDistance = 7.5;
    controls.target.set(0, 0, 0);
    controlsRef.current = controls;

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = clock.getDelta();
      if (modelRootRef.current && settingsRef.current.autoRotate) {
        modelRootRef.current.rotation.y += dt * settingsRef.current.rotateSpeed * 0.55;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      pmrem.dispose();
      envTex.dispose();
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

        // Normalize bounding box to fit studio stage cleanly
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

  // Sync wireframe, exposure, backdrop shadow, and camera reset
  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.toneMappingExposure = settings.exposure;
    }
    if (shadowMatRef.current) {
      shadowMatRef.current.opacity = BACKDROP_STYLES[settings.backdrop].floorOpacity;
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
    }
  }, [settings.wireframe, settings.exposure, settings.backdrop]);

  useEffect(() => {
    if (settings.resetNonce > 0 && cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(2.4, 1.5, 3.1);
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [settings.resetNonce]);

  const theme = BACKDROP_STYLES[settings.backdrop];

  return (
    <div
      className={`relative w-full h-full min-h-[540px] lg:min-h-[640px] rounded-[28px] overflow-hidden border border-black/10 transition-colors duration-300 ${theme.bgClass} ${theme.gridClass}`}
    >
      {/* Top-Left Stage Chrome (matching @Ethanm876 reference canvas chrome) */}
      <div className="pointer-events-none absolute top-6 left-6 z-10 flex flex-col gap-1">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium bg-[#121215] text-white shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            STAGE // {asset?.indexLabel || "01"}
          </span>
          <span
            className={`text-xs font-mono opacity-65 ${theme.textClass}`}
          >
            {asset?.polygons} · {asset?.fileSizeKb} KB .GLB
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

      {/* Far-Left Vertical Dot Rail (interactive quick-switcher like the reference video) */}
      <div className="absolute left-5 top-1/2 -translate-y-1/2 z-10 hidden sm:flex flex-col gap-2.5">
        {assets.slice(0, 6).map((item) => {
          const active = item.id === asset?.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectAsset(item)}
              title={`${item.indexLabel} · ${item.title}`}
              className={`group flex items-center gap-2 transition-all cursor-pointer`}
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
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Loading / Error overlay */}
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

      {/* Bottom-Left Compact Asset Switcher Pill Strip */}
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
          <span className="font-semibold text-[#2563EB]">{asset?.creatorLocation}</span>
        </div>
      </div>
    </div>
  );
};
