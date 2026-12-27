import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";

/**
 * Pure Node.js THREE.Group -> Binary glTF 2.0 (.glb) serializer.
 * Exports multi-part PBR meshes (position, normal, indices, baseColorFactor,
 * metallicFactor, roughnessFactor, emissiveFactor, transforms) with zero DOM deps.
 */
function exportGroupToGLB(root: THREE.Group): Buffer {
  root.updateMatrixWorld(true);

  const buffers: Buffer[] = [];
  let byteOffset = 0;

  const bufferViews: any[] = [];
  const accessors: any[] = [];
  const materials: any[] = [];
  const meshes: any[] = [];
  const nodes: any[] = [];

  const pad4 = (n: number) => (4 - (n % 4)) % 4;

  function pushBuffer(data: Buffer, target?: number): number {
    const pad = pad4(byteOffset);
    if (pad > 0) {
      buffers.push(Buffer.alloc(pad));
      byteOffset += pad;
    }
    const bvIndex = bufferViews.length;
    const bv: any = {
      buffer: 0,
      byteOffset,
      byteLength: data.byteLength,
    };
    if (target) bv.target = target;
    bufferViews.push(bv);
    buffers.push(data);
    byteOffset += data.byteLength;
    return bvIndex;
  }

  const childNodeIndices: number[] = [];

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;

    const geom = obj.geometry.clone();
    if (!geom.attributes.normal) {
      geom.computeVertexNormals();
    }

    // Apply mesh world transform directly into vertices for clean single-level nodes
    obj.updateMatrixWorld(true);
    geom.applyMatrix4(obj.matrixWorld);

    const posAttr = geom.attributes.position;
    const normAttr = geom.attributes.normal;
    const posArr = new Float32Array(posAttr.count * 3);
    const normArr = new Float32Array(normAttr.count * 3);

    const minPos = [Infinity, Infinity, Infinity];
    const maxPos = [-Infinity, -Infinity, -Infinity];

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      posArr[i * 3] = x;
      posArr[i * 3 + 1] = y;
      posArr[i * 3 + 2] = z;
      if (x < minPos[0]) minPos[0] = x;
      if (y < minPos[1]) minPos[1] = y;
      if (z < minPos[2]) minPos[2] = z;
      if (x > maxPos[0]) maxPos[0] = x;
      if (y > maxPos[1]) maxPos[1] = y;
      if (z > maxPos[2]) maxPos[2] = z;

      normArr[i * 3] = normAttr.getX(i);
      normArr[i * 3 + 1] = normAttr.getY(i);
      normArr[i * 3 + 2] = normAttr.getZ(i);
    }

    const posBuf = Buffer.from(posArr.buffer);
    const normBuf = Buffer.from(normArr.buffer);
    const posBV = pushBuffer(posBuf, 34962);
    const normBV = pushBuffer(normBuf, 34962);

    const posAcc = accessors.length;
    accessors.push({
      bufferView: posBV,
      componentType: 5126, // FLOAT
      count: posAttr.count,
      type: "VEC3",
      min: minPos,
      max: maxPos,
    });

    const normAcc = accessors.length;
    accessors.push({
      bufferView: normBV,
      componentType: 5126,
      count: normAttr.count,
      type: "VEC3",
    });

    let indexAcc: number | undefined;
    if (geom.index) {
      const idx = geom.index;
      const idxArr = new Uint32Array(idx.count);
      for (let i = 0; i < idx.count; i++) idxArr[i] = idx.getX(i);
      const idxBV = pushBuffer(Buffer.from(idxArr.buffer), 34963);
      indexAcc = accessors.length;
      accessors.push({
        bufferView: idxBV,
        componentType: 5125, // UNSIGNED_INT
        count: idx.count,
        type: "SCALAR",
      });
    }

    const mat = obj.material as THREE.MeshStandardMaterial;
    const color = mat?.color ? mat.color : new THREE.Color(0xcccccc);
    const emissive = mat?.emissive ? mat.emissive : new THREE.Color(0x000000);
    const emissiveIntensity = mat?.emissiveIntensity ?? 1;

    const matIndex = materials.length;
    const gltfMat: any = {
      name: mat?.name || `Mat_${matIndex}`,
      pbrMetallicRoughness: {
        baseColorFactor: [color.r, color.g, color.b, mat?.opacity ?? 1.0],
        metallicFactor: mat?.metalness ?? 0.2,
        roughnessFactor: mat?.roughness ?? 0.5,
      },
      doubleSided: mat?.side === THREE.DoubleSide,
    };
    if (emissive.r > 0 || emissive.g > 0 || emissive.b > 0) {
      gltfMat.emissiveFactor = [
        Math.min(1, emissive.r * emissiveIntensity),
        Math.min(1, emissive.g * emissiveIntensity),
        Math.min(1, emissive.b * emissiveIntensity),
      ];
    }
    if (mat?.transparent && (mat?.opacity ?? 1) < 1) {
      gltfMat.alphaMode = "BLEND";
    }
    materials.push(gltfMat);

    const primitive: any = {
      attributes: {
        POSITION: posAcc,
        NORMAL: normAcc,
      },
      material: matIndex,
    };
    if (indexAcc !== undefined) primitive.indices = indexAcc;

    const meshIndex = meshes.length;
    meshes.push({
      name: obj.name || `Mesh_${meshIndex}`,
      primitives: [primitive],
    });

    const nodeIndex = nodes.length;
    nodes.push({
      name: obj.name || `Node_${nodeIndex}`,
      mesh: meshIndex,
    });
    childNodeIndices.push(nodeIndex);
  });

  // Pad binary chunk to 4-byte boundary
  const binPad = pad4(byteOffset);
  if (binPad > 0) {
    buffers.push(Buffer.alloc(binPad));
    byteOffset += binPad;
  }
  const binChunkData = Buffer.concat(buffers);

  const gltfJson = {
    asset: { version: "2.0", generator: "Mesh402 Studio GLB Exporter" },
    scene: 0,
    scenes: [{ name: "Scene", nodes: childNodeIndices }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binChunkData.byteLength }],
  };

  let jsonStr = JSON.stringify(gltfJson);
  const jsonBufRaw = Buffer.from(jsonStr, "utf8");
  const jsonPad = pad4(jsonBufRaw.byteLength);
  const jsonChunkData =
    jsonPad > 0
      ? Buffer.concat([jsonBufRaw, Buffer.from(" ".repeat(jsonPad), "utf8")])
      : jsonBufRaw;

  const totalLength = 12 + 8 + jsonChunkData.byteLength + 8 + binChunkData.byteLength;
  const header = Buffer.alloc(12);
  header.write("glTF", 0, "ascii");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunkData.byteLength, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // JSON

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunkData.byteLength, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // BIN

  return Buffer.concat([header, jsonHeader, jsonChunkData, binHeader, binChunkData]);
}

function addPart(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
  name?: string
) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...pos);
  m.rotation.set(...rot);
  m.scale.set(...scale);
  if (name) m.name = name;
  group.add(m);
  return m;
}

// 1. Orbital Relay Satellite (Stellar-themed hero model)
function buildOrbitalSatellite(): THREE.Group {
  const g = new THREE.Group();
  const titanium = new THREE.MeshStandardMaterial({ color: 0xe2e5ec, metalness: 0.78, roughness: 0.25 });
  const darkCarbon = new THREE.MeshStandardMaterial({ color: 0x1b1e28, metalness: 0.55, roughness: 0.35 });
  const goldFoil = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 });
  const solarBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.65, roughness: 0.22 });
  const cobaltGlow = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 0.9,
    metalness: 0.2,
    roughness: 0.2,
  });

  // Main hexagonal core bus
  addPart(g, new THREE.CylinderGeometry(0.42, 0.42, 0.95, 6), goldFoil, [0, 0, 0], [0, 0, 0], [1, 1, 1], "CoreBus");
  addPart(g, new THREE.CylinderGeometry(0.46, 0.46, 0.14, 6), darkCarbon, [0, 0.48, 0], [0, 0, 0], [1, 1, 1], "TopCap");
  addPart(g, new THREE.CylinderGeometry(0.46, 0.46, 0.14, 6), darkCarbon, [0, -0.48, 0], [0, 0, 0], [1, 1, 1], "BottomCap");

  // Orbital gyro ring
  addPart(g, new THREE.TorusGeometry(0.76, 0.045, 20, 48), titanium, [0, 0, 0], [Math.PI / 3, Math.PI / 6, 0], [1, 1, 1], "GyroRing");
  addPart(g, new THREE.TorusGeometry(0.62, 0.025, 16, 48), cobaltGlow, [0, 0, 0], [-Math.PI / 3, 0, Math.PI / 5], [1, 1, 1], "SignalRing");

  // Parabolic communication dish
  addPart(g, new THREE.CylinderGeometry(0.05, 0.06, 0.35, 16), titanium, [0, 0.7, 0]);
  addPart(g, new THREE.SphereGeometry(0.36, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), titanium, [0, 0.72, 0], [Math.PI, 0, 0], [1, 0.65, 1], "Dish");
  addPart(g, new THREE.SphereGeometry(0.075, 16, 16), cobaltGlow, [0, 1.02, 0], [0, 0, 0], [1, 1, 1], "Beacon");

  // Thruster nozzle
  addPart(g, new THREE.ConeGeometry(0.22, 0.34, 24, 1, true), darkCarbon, [0, -0.68, 0], [0, 0, 0]);
  addPart(g, new THREE.SphereGeometry(0.11, 16, 16), cobaltGlow, [0, -0.62, 0]);

  // Dual articulated solar wings
  for (const dir of [-1, 1]) {
    addPart(g, new THREE.CylinderGeometry(0.035, 0.035, 0.5, 12), titanium, [dir * 0.62, 0, 0], [0, 0, Math.PI / 2]);
    addPart(g, new THREE.BoxGeometry(1.15, 0.58, 0.035), darkCarbon, [dir * 1.35, 0, 0], [0.22, 0, 0], [1, 1, 1], `WingFrame_${dir}`);
    // Solar cell sub-panels
    for (let i = -1; i <= 1; i++) {
      addPart(
        g,
        new THREE.BoxGeometry(0.33, 0.48, 0.045),
        solarBlue,
        [dir * (1.35 + i * 0.36), 0, 0],
        [0.22, 0, 0],
        [1, 1, 1],
        `SolarCell_${dir}_${i}`
      );
    }
  }

  g.rotation.set(0.15, -0.4, 0.12);
  return g;
}

// 2. Aegis Companion Bot (Stylized Robot Character)
function buildCompanionBot(): THREE.Group {
  const g = new THREE.Group();
  const ceramicWhite = new THREE.MeshStandardMaterial({ color: 0xf4f4f6, metalness: 0.15, roughness: 0.25 });
  const matteSlate = new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.45, roughness: 0.4 });
  const coralAccent = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.3, roughness: 0.3 });
  const visorCyan = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.85,
    metalness: 0.1,
    roughness: 0.15,
  });

  // Head
  addPart(g, new THREE.BoxGeometry(0.76, 0.56, 0.62), ceramicWhite, [0, 0.66, 0], [0, 0, 0], [1, 1, 1], "Head");
  addPart(g, new THREE.BoxGeometry(0.64, 0.3, 0.08), matteSlate, [0, 0.66, 0.29], [0, 0, 0], [1, 1, 1], "VisorFrame");
  // Eyes
  addPart(g, new THREE.SphereGeometry(0.068, 20, 20), visorCyan, [-0.15, 0.67, 0.32], [0, 0, 0], [1.1, 1.3, 0.5], "EyeL");
  addPart(g, new THREE.SphereGeometry(0.068, 20, 20), visorCyan, [0.15, 0.67, 0.32], [0, 0, 0], [1.1, 1.3, 0.5], "EyeR");
  // Ear pods & antenna
  addPart(g, new THREE.CylinderGeometry(0.14, 0.14, 0.1, 24), coralAccent, [-0.41, 0.66, 0], [0, 0, Math.PI / 2]);
  addPart(g, new THREE.CylinderGeometry(0.14, 0.14, 0.1, 24), coralAccent, [0.41, 0.66, 0], [0, 0, Math.PI / 2]);
  addPart(g, new THREE.CylinderGeometry(0.02, 0.025, 0.26, 12), matteSlate, [0.22, 1.05, -0.05], [0, 0, -0.2]);
  addPart(g, new THREE.SphereGeometry(0.055, 16, 16), coralAccent, [0.25, 1.19, -0.05]);

  // Neck & Torso
  addPart(g, new THREE.CylinderGeometry(0.16, 0.2, 0.18, 20), matteSlate, [0, 0.33, 0]);
  addPart(g, new THREE.CylinderGeometry(0.38, 0.3, 0.68, 28), ceramicWhite, [0, -0.08, 0], [0, 0, 0], [1.1, 1, 0.85], "Torso");
  addPart(g, new THREE.TorusGeometry(0.13, 0.032, 16, 32), visorCyan, [0, 0.02, 0.31], [0, 0, 0], [1, 1, 0.5], "ChestCore");
  addPart(g, new THREE.BoxGeometry(0.54, 0.14, 0.44), matteSlate, [0, -0.46, 0]);

  // Arms
  for (const s of [-1, 1]) {
    addPart(g, new THREE.SphereGeometry(0.13, 18, 18), coralAccent, [s * 0.52, 0.16, 0]);
    addPart(g, new THREE.CapsuleGeometry(0.095, 0.36, 12, 20), ceramicWhite, [s * 0.58, -0.1, 0.05], [-0.25, 0, s * 0.16]);
    addPart(g, new THREE.SphereGeometry(0.095, 16, 16), matteSlate, [s * 0.63, -0.36, 0.12]);
  }

  // Legs & Boots
  for (const s of [-1, 1]) {
    addPart(g, new THREE.CapsuleGeometry(0.11, 0.32, 12, 20), matteSlate, [s * 0.2, -0.72, 0]);
    addPart(g, new THREE.BoxGeometry(0.24, 0.16, 0.36), ceramicWhite, [s * 0.2, -0.98, 0.05]);
    addPart(g, new THREE.BoxGeometry(0.25, 0.06, 0.38), coralAccent, [s * 0.2, -1.07, 0.05]);
  }

  return g;
}

// 3. Bauhaus Cantilever Lounge Chair (Architectural Furniture)
function buildDesignerChair(): THREE.Group {
  const g = new THREE.Group();
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdbe0e8, metalness: 0.92, roughness: 0.12 });
  const terracotta = new THREE.MeshStandardMaterial({ color: 0xc2410c, metalness: 0.05, roughness: 0.65 });
  const oakWood = new THREE.MeshStandardMaterial({ color: 0xb47b47, metalness: 0.05, roughness: 0.55 });

  // Seat cushion & wooden shell
  addPart(g, new THREE.BoxGeometry(1.1, 0.14, 0.95), terracotta, [0, -0.05, 0.05], [-0.08, 0, 0], [1, 1, 1], "SeatCushion");
  addPart(g, new THREE.BoxGeometry(1.14, 0.06, 0.98), oakWood, [0, -0.14, 0.05], [-0.08, 0, 0], [1, 1, 1], "SeatShell");

  // Backrest cushion & shell
  addPart(g, new THREE.BoxGeometry(1.1, 0.72, 0.14), terracotta, [0, 0.44, -0.44], [-0.22, 0, 0], [1, 1, 1], "BackCushion");
  addPart(g, new THREE.BoxGeometry(1.14, 0.76, 0.06), oakWood, [0, 0.42, -0.52], [-0.22, 0, 0], [1, 1, 1], "BackShell");

  // Tubular chrome sled frame & armrests
  for (const s of [-1, 1]) {
    const x = s * 0.6;
    // Floor runner
    addPart(g, new THREE.CylinderGeometry(0.032, 0.032, 1.05, 16), chrome, [x, -0.78, 0.02], [Math.PI / 2, 0, 0]);
    // Front vertical leg
    addPart(g, new THREE.CylinderGeometry(0.032, 0.032, 1.08, 16), chrome, [x, -0.24, 0.52], [0, 0, 0]);
    // Top armrest bar
    addPart(g, new THREE.CylinderGeometry(0.032, 0.032, 0.98, 16), chrome, [x, 0.3, 0.04], [Math.PI / 2, 0, 0]);
    // Wooden armrest pad
    addPart(g, new THREE.BoxGeometry(0.11, 0.05, 0.65), oakWood, [x, 0.34, 0.12]);
    // Rear support bar
    addPart(g, new THREE.CylinderGeometry(0.032, 0.032, 0.52, 16), chrome, [x, 0.05, -0.45], [-0.22, 0, 0]);
    // Corner joints
    addPart(g, new THREE.SphereGeometry(0.034, 12, 12), chrome, [x, -0.78, 0.52]);
    addPart(g, new THREE.SphereGeometry(0.034, 12, 12), chrome, [x, 0.3, 0.52]);
    addPart(g, new THREE.SphereGeometry(0.034, 12, 12), chrome, [x, 0.3, -0.44]);
  }
  // Crossbar under seat
  addPart(g, new THREE.CylinderGeometry(0.028, 0.028, 1.2, 16), chrome, [0, -0.2, 0.42], [0, 0, Math.PI / 2]);
  addPart(g, new THREE.CylinderGeometry(0.028, 0.028, 1.2, 16), chrome, [0, -0.78, -0.48], [0, 0, Math.PI / 2]);

  return g;
}

// 4. Prism Relic Monolith (Sci-Fi Game Environment Prop)
function buildPrismMonolith(): THREE.Group {
  const g = new THREE.Group();
  const obsidian = new THREE.MeshStandardMaterial({ color: 0x161822, metalness: 0.6, roughness: 0.28 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.88, roughness: 0.22 });
  const emeraldCrystal = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.55,
    metalness: 0.25,
    roughness: 0.1,
  });

  // Stepped stone pedestal
  addPart(g, new THREE.CylinderGeometry(0.82, 0.92, 0.16, 8), obsidian, [0, -0.82, 0]);
  addPart(g, new THREE.CylinderGeometry(0.64, 0.72, 0.18, 8), obsidian, [0, -0.65, 0]);
  addPart(g, new THREE.TorusGeometry(0.68, 0.025, 14, 32), brass, [0, -0.56, 0], [Math.PI / 2, 0, 0]);

  // Levitating central octahedron crystal
  addPart(g, new THREE.OctahedronGeometry(0.54, 0), emeraldCrystal, [0, 0.22, 0], [0, Math.PI / 4, 0], [0.75, 1.45, 0.75], "MainCrystal");

  // Orbiting brass astrolabe rings
  addPart(g, new THREE.TorusGeometry(0.76, 0.03, 18, 56), brass, [0, 0.22, 0], [Math.PI / 3, 0.4, 0], [1, 1, 1], "AstrolabeOuter");
  addPart(g, new THREE.TorusGeometry(0.58, 0.022, 16, 48), brass, [0, 0.22, 0], [-Math.PI / 4, -0.6, 0.3], [1, 1, 1], "AstrolabeInner");

  // 4 floating mini shards
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    addPart(
      g,
      new THREE.OctahedronGeometry(0.12, 0),
      emeraldCrystal,
      [Math.cos(angle) * 0.62, -0.15 + (i % 2) * 0.35, Math.sin(angle) * 0.62],
      [0.3, angle, 0.2],
      [0.7, 1.5, 0.7]
    );
  }

  return g;
}

// 5. Aero-X Racing Helmet (Wearable / Product Design)
function buildAeroHelmet(): THREE.Group {
  const g = new THREE.Group();
  const pearlShell = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.35, roughness: 0.18 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.55, roughness: 0.32 });
  const iridVisor = new THREE.MeshStandardMaterial({
    color: 0x4f46e5,
    emissive: 0x312e81,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.08,
  });
  const crimsonStripe = new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.3, roughness: 0.25 });

  // Main helmet dome
  addPart(g, new THREE.SphereGeometry(0.68, 36, 28), pearlShell, [0, 0.12, -0.04], [0, 0, 0], [0.92, 1.0, 1.12], "ShellDome");
  // Chin guard
  addPart(g, new THREE.CylinderGeometry(0.56, 0.48, 0.34, 28, 1, false, -Math.PI * 0.55, Math.PI * 1.1), pearlShell, [0, -0.26, 0.18], [0.18, 0, 0], [0.95, 1, 1.05], "ChinGuard");
  addPart(g, new THREE.BoxGeometry(0.32, 0.14, 0.12), carbon, [0, -0.28, 0.74], [0.15, 0, 0], [1, 1, 1], "ChinVent");

  // Visor shield
  addPart(
    g,
    new THREE.SphereGeometry(0.65, 32, 20, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.32, Math.PI * 0.3),
    iridVisor,
    [0, 0.1, 0.08],
    [0, Math.PI / 2, 0],
    [1.08, 1.0, 0.94],
    "Visor"
  );

  // Center aero fin / crest
  addPart(g, new THREE.BoxGeometry(0.11, 0.16, 0.92), crimsonStripe, [0, 0.78, -0.14], [-0.14, 0, 0], [1, 1, 1], "AeroFin");
  // Rear spoiler
  addPart(g, new THREE.BoxGeometry(0.76, 0.12, 0.28), carbon, [0, 0.16, -0.82], [0.3, 0, 0], [1, 1, 1], "RearSpoiler");
  // Neck collar rim
  addPart(g, new THREE.TorusGeometry(0.5, 0.08, 16, 36), carbon, [0, -0.48, -0.02], [Math.PI / 2, 0, 0], [0.92, 1.08, 1], "NeckCollar");
  // Side pivot discs
  addPart(g, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 24), crimsonStripe, [-0.62, 0.08, 0.08], [0, 0, Math.PI / 2]);
  addPart(g, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 24), crimsonStripe, [0.62, 0.08, 0.08], [0, 0, Math.PI / 2]);

  return g;
}

const outDir = path.resolve(process.cwd(), "uploads");
fs.mkdirSync(outDir, { recursive: true });

const models: Array<{ filename: string; build: () => THREE.Group }> = [
  { filename: "orbital-relay-satellite.glb", build: buildOrbitalSatellite },
  { filename: "aegis-companion-bot.glb", build: buildCompanionBot },
  { filename: "bauhaus-cantilever-chair.glb", build: buildDesignerChair },
  { filename: "prism-relic-monolith.glb", build: buildPrismMonolith },
  { filename: "aero-x-racing-helmet.glb", build: buildAeroHelmet },
];

for (const item of models) {
  const group = item.build();
  const glb = exportGroupToGLB(group);
  const fullPath = path.join(outDir, item.filename);
  fs.writeFileSync(fullPath, glb);
  console.log(`Generated ${item.filename} (${(glb.byteLength / 1024).toFixed(1)} KB)`);
}
