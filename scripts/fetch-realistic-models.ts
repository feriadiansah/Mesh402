import fs from "node:fs";
import path from "node:path";

interface ModelSpec {
  polyHavenId: string;
  outFilename: string;
}

const MODELS: ModelSpec[] = [
  { polyHavenId: "Camera_01", outFilename: "vintage-slr-camera.glb" },
  { polyHavenId: "GreenChair_01", outFilename: "midcentury-armchair.glb" },
  { polyHavenId: "Lantern_01", outFilename: "brass-field-lantern.glb" },
  { polyHavenId: "ArmChair_01", outFilename: "tufted-leather-chair.glb" },
  { polyHavenId: "CashRegister_01", outFilename: "antique-brass-register.glb" },
];

const pad4 = (n: number) => (4 - (n % 4)) % 4;

async function downloadBuffer(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function packPolyHavenToGLB(spec: ModelSpec, outDir: string) {
  console.log(`Fetching ${spec.polyHavenId} (1k CC0 PBR) from Poly Haven...`);
  const metaRes = await fetch(`https://api.polyhaven.com/files/${spec.polyHavenId}`);
  if (!metaRes.ok) throw new Error(`Failed metadata for ${spec.polyHavenId}`);
  const meta = (await metaRes.json()) as any;
  const gltfEntry = meta.gltf?.["1k"]?.gltf;
  if (!gltfEntry) throw new Error(`No 1k glTF entry for ${spec.polyHavenId}`);

  const gltfJsonBuf = await downloadBuffer(gltfEntry.url);
  const gltf = JSON.parse(gltfJsonBuf.toString("utf8"));

  // Map relative include paths to URLs
  const includeMap: Record<string, string> = {};
  for (const [relPath, info] of Object.entries<any>(gltfEntry.include || {})) {
    includeMap[relPath] = info.url;
  }

  const binChunks: Buffer[] = [];
  let byteOffset = 0;

  const appendToBin = (buf: Buffer): { byteOffset: number; byteLength: number } => {
    const pad = pad4(byteOffset);
    if (pad > 0) {
      binChunks.push(Buffer.alloc(pad));
      byteOffset += pad;
    }
    const start = byteOffset;
    binChunks.push(buf);
    byteOffset += buf.byteLength;
    return { byteOffset: start, byteLength: buf.byteLength };
  };

  // 1) Embed original geometry .bin buffer(s)
  const originalBufferOffsets: number[] = [];
  for (const b of gltf.buffers || []) {
    const uri: string = b.uri;
    const url = includeMap[uri];
    if (!url) throw new Error(`Missing buffer include for ${uri}`);
    const data = await downloadBuffer(url);
    const placed = appendToBin(data);
    originalBufferOffsets.push(placed.byteOffset);
  }

  // Adjust existing bufferViews to point to buffer 0 with updated offset
  gltf.bufferViews = gltf.bufferViews || [];
  for (const bv of gltf.bufferViews) {
    const oldBufIdx = bv.buffer ?? 0;
    bv.buffer = 0;
    bv.byteOffset = (bv.byteOffset || 0) + (originalBufferOffsets[oldBufIdx] || 0);
  }

  // 2) Embed every PBR image texture into the binary chunk as bufferView + mimeType
  for (const img of gltf.images || []) {
    if (!img.uri) continue;
    const url = includeMap[img.uri];
    if (!url) throw new Error(`Missing image include for ${img.uri}`);
    const imgBuf = await downloadBuffer(url);
    const placed = appendToBin(imgBuf);

    const bvIndex = gltf.bufferViews.length;
    gltf.bufferViews.push({
      buffer: 0,
      byteOffset: placed.byteOffset,
      byteLength: placed.byteLength,
    });

    const lower = img.uri.toLowerCase();
    img.mimeType = lower.endsWith(".png") ? "image/png" : "image/jpeg";
    img.bufferView = bvIndex;
    delete img.uri;
  }

  // Final pad for BIN chunk
  const endPad = pad4(byteOffset);
  if (endPad > 0) {
    binChunks.push(Buffer.alloc(endPad));
    byteOffset += endPad;
  }
  const binData = Buffer.concat(binChunks);

  // Single embedded GLB buffer
  gltf.buffers = [{ byteLength: binData.byteLength }];

  // Build JSON chunk padded with spaces (0x20) to 4-byte boundary
  const jsonRaw = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPad = pad4(jsonRaw.byteLength);
  const jsonData =
    jsonPad > 0
      ? Buffer.concat([jsonRaw, Buffer.from(" ".repeat(jsonPad), "utf8")])
      : jsonRaw;

  const totalLen = 12 + 8 + jsonData.byteLength + 8 + binData.byteLength;
  const header = Buffer.alloc(12);
  header.write("glTF", 0, "ascii");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonData.byteLength, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4);

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binData.byteLength, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);

  const glb = Buffer.concat([header, jsonHeader, jsonData, binHeader, binData]);
  const outPath = path.join(outDir, spec.outFilename);
  fs.writeFileSync(outPath, glb);
  console.log(`✓ Packed ${spec.outFilename} (${(glb.byteLength / 1024).toFixed(1)} KB)`);
}

async function main() {
  const outDir = path.resolve(process.cwd(), "uploads");
  fs.mkdirSync(outDir, { recursive: true });
  for (const spec of MODELS) {
    await packPolyHavenToGLB(spec, outDir);
  }
  console.log("\nAll 5 photorealistic CC0 PBR .glb models are ready!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
