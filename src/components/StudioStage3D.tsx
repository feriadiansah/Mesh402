import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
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
  "warm-sand": {
    bgClass: "bg-[#E4DDD1]",
    gridClass: "studio-dot-grid",
    textClass: "text-[#1C1917]",
    floorOpacity: 0.32,
    clearHex: 0xe4ddd1,
  },
  obsidian: {
    bgClass: "bg-[#111216]",
    gridClass: "studio-dot-grid-dark",
    textClass: "text-white",
    floorOpacity: 0.62,
    clearHex: 0x111216,
  },
};

const FLOOR_Y = -0.95;

/**
 * Neutral photographic Studio Softbox HDRI environment.
 * Produces natural specular highlights on brass, leather, glass, wood, and camera lenses
 * without artificial neon tinting.
 */
function buildPhotographicStudioEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x2c2b29);

  const room = new THREE.Mesh(
    new THREE.BoxGeometry(24, 16, 24),
    new THREE.MeshBasicMaterial({ color: 0x383633, side: THREE.BackSide })
  );
  envScene.add(room);

  const addSoftbox = (
    color: number,
    intensity: number,
    w: number,
    h: number,
    pos: [number, number, number],
    rot: [number, number, number]
  ) => {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(intensity),
        side: THREE.DoubleSide,
      })
    );
    panel.position.set(...pos);
    panel.rotation.set(...rot);
    envScene.add(panel);
  };

  // Overhead daylight softbox
  addSoftbox(0xfffdf8, 4.6, 10, 7, [0, 7.6, 0.5], [Math.PI / 2, 0, 0]);
  // Right warm key softbox
  addSoftbox(0xfff5e6, 3.8, 6, 8, [9.5, 2.5, 5], [0, -Math.PI / 2.6, 0]);
  // Left soft neutral fill
  addSoftbox(0xf1f5f9, 2.6, 5.5, 8, [-9.5, 2, -1], [0, Math.PI / 2.2, 0]);
  // Rear subtle rim for silhouette separation
  addSoftbox(0xfffbeb, 2.2, 8, 3.5, [0, 3.8, -10], [0, 0, 0]);
  // Natural floor bounce
  addSoftbox(0xa8a29e, 1.1, 16, 16, [0, -7.5, 0], [-Math.PI / 2, 0, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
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
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelRootRef = useRef<THREE.Group | null>(null);
  const shadowMatRef = useRef<THREE.ShadowMaterial | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Initialize crisp photographic WebGL studio stage
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(
      BACKDROP_STYLES[settingsRef.current.backdrop].clearHex
    );
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      34,
      container.clientWidth / container.clientHeight,
      0.05,
      100
    );
    camera.position.set(2.35, 1.15, 2.95);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = settingsRef.current.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Photographic Softbox HDRI environment
    const envTex = buildPhotographicStudioEnv(renderer);
    scene.environment = envTex;

    // Balanced studio 3-point lighting
    const hemi = new THREE.HemisphereLight(0xfffdf9, 0xb8b0a4, 0.55);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.2);
    keyLight.position.set(4.5, 6.8, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -2.8;
    keyLight.shadow.camera.right = 2.8;
    keyLight.shadow.camera.top = 2.8;
    keyLight.shadow.camera.bottom = -2.8;
    keyLight.shadow.bias = -0.0003;
    keyLight.shadow.normalBias = 0.018;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.95);
    rimLight.position.set(-4.5, 3.5, -4.0);
    scene.add(rimLight);

    // Clean matte ground contact shadow plane (no neon rings)
    const shadowMat = new THREE.ShadowMaterial({
      opacity: BACKDROP_STYLES[settingsRef.current.backdrop].floorOpacity,
    });
    shadowMatRef.current = shadowMat;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), shadowMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y;
    floor.receiveShadow = true;
    scene.add(floor);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.4;
    controls.maxDistance = 6.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.03; // Keep camera naturally above studio floor
    controls.target.set(0, -0.05, 0);
    controlsRef.current = controls;

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = clock.getDelta();
      if (modelRootRef.current && settingsRef.current.autoRotate) {
        modelRootRef.current.rotation.y +=
          dt * settingsRef.current.rotateSpeed * 0.35;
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
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Load GLB and ground it physically onto FLOOR_Y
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

        // Normalize scale & place the exact bottom of the model cleanly on the studio floor
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 1.95 / maxDim;
        model.scale.setScalar(scale);

        // Recompute scaled bounds to sit flush on FLOOR_Y
        model.position.set(
          -center.x * scale,
          FLOOR_Y - box.min.y * scale,
          -center.z * scale
        );

        // Aim camera target vertically at visual midpoint of the grounded object
        const midY = FLOOR_Y + (size.y * scale) * 0.48;
        if (controlsRef.current) {
          controlsRef.current.target.set(0, midY, 0);
          controlsRef.current.update();
        }

        const maxAniso = rendererRef.current?.capabilities.getMaxAnisotropy() || 8;
        model.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            const mats = Array.isArray(child.material)
              ? child.material
              : [child.material];
            for (const m of mats) {
              if (m instanceof THREE.MeshStandardMaterial) {
                m.wireframe = settingsRef.current.wireframe;
                m.envMapIntensity = 1.15;
                if (m.map) m.map.anisotropy = maxAniso;
                if (m.normalMap) m.normalMap.anisotropy = maxAniso;
                if (m.roughnessMap) m.roughnessMap.anisotropy = maxAniso;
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

  // Sync interactive controls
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
      cameraRef.current.position.set(2.35, 1.15, 2.95);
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
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            STAGE // {asset?.indexLabel || "01"}
          </span>
          <span className={`text-xs font-mono opacity-65 ${theme.textClass}`}>
            {asset?.polygons} · {asset?.fileSizeKb} KB .GLB · Photogrammetry PBR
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
                    ? "w-2.5 h-7 bg-[#2563EB]"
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
            Loading PBR .glb asset...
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
