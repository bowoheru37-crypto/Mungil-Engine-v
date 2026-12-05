import { ArtStyles } from '../engine/artStyles';
import {
  ArtStyleSpec,
  GeneratedCutsceneSpec,
  GeneratedMesh3DSpec,
  GeneratedSfxSpec,
  GeneratedTerrainSpec,
  StyleOverrides
} from '../engine/types';
import { GameCanvasRenderers, shadeHexColor } from './gameCanvasRenderers';

let meshScratchVertCap = 0;
let meshRotX = new Float32Array(0);
let meshRotY = new Float32Array(0);
let meshRotZ = new Float32Array(0);
let meshScrX = new Float32Array(0);
let meshScrY = new Float32Array(0);

let meshScratchTriCap = 0;
let meshTriZ = new Float32Array(0);
let meshTriIdx = new Int32Array(0);
const meshTriShades: string[] = [];

function ensureMeshScratch(vertCount: number, triCount: number): void {
  if (vertCount > meshScratchVertCap) {
    meshScratchVertCap = Math.max(vertCount, 256);
    meshRotX = new Float32Array(meshScratchVertCap);
    meshRotY = new Float32Array(meshScratchVertCap);
    meshRotZ = new Float32Array(meshScratchVertCap);
    meshScrX = new Float32Array(meshScratchVertCap);
    meshScrY = new Float32Array(meshScratchVertCap);
  }
  if (triCount > meshScratchTriCap) {
    meshScratchTriCap = Math.max(triCount, 512);
    meshTriZ = new Float32Array(meshScratchTriCap);
    meshTriIdx = new Int32Array(meshScratchTriCap);
  }
}

export const GeneratorRenderers = {
  drawTerrainCanvas(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: GeneratedTerrainSpec,
    style: ArtStyleSpec
  ): void {
    const bg =
      spec.biome === 'storm' ? '#0f172a' : spec.biome === 'obsidian' ? '#140b24' : '#0b1e2e';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const colW = w / Math.max(1, spec.heights.length);
    const hex =
      spec.biome === 'storm' ? style.palette[1] : spec.biome === 'obsidian' ? style.palette[7] : style.palette[2];

    for (let idx = 0; idx < spec.heights.length; idx++) {
      const ht = spec.heights[idx];
      const bh = (ht / 150) * h * 0.78;
      const x = idx * colW;
      const y = h - bh;
      if (spec.mode === '3D-Heightmap') {
        ctx.fillStyle = ArtStyles.applyStyleTint(hex, ArtStyles.DEFAULT_STYLE_OVERRIDES, 0.85);
        ctx.fillRect(x, y, colW + 0.5, bh);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(x, y, colW + 0.5, 4);
      } else {
        ctx.fillStyle = hex;
        ctx.fillRect(x, y, colW + 0.5, bh);
      }
    }

    ctx.fillStyle = '#fbbf24';
    for (let i = 0; i < spec.platforms.length; i++) {
      const p = spec.platforms[i];
      const sx = (p.x / 540) * w;
      const sy = (p.y / 240) * h;
      const sw = (p.w / 540) * w;
      ctx.fillRect(sx, sy, sw, 6);
    }
  },

  drawSfxWaveformCanvas(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: GeneratedSfxSpec
  ): void {
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, w, h);
    const midY = h * 0.5;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const steps = 72;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const env = (1 - t) * (1 - t);
      const freq = spec.freqStart + (spec.freqEnd - spec.freqStart) * t;
      const phase = t * (freq / 45);
      let yNorm: number;
      if (spec.wave === 'square') {
        yNorm = Math.sin(phase * 2 * Math.PI) >= 0 ? 1 : -1;
      } else if (spec.wave === 'sawtooth') {
        yNorm = (phase % 1) * 2 - 1;
      } else if (spec.wave === 'triangle') {
        yNorm = 1 - 4 * Math.abs((phase % 1) - 0.5);
      } else {
        yNorm = Math.sin(phase * 2 * Math.PI);
      }
      const px = t * w;
      const py = midY - yNorm * env * h * 0.38;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  },

  drawCutsceneCanvas(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    spec: GeneratedCutsceneSpec,
    playheadSec: number,
    style: ArtStyleSpec,
    overrides: StyleOverrides
  ): void {
    ctx.fillStyle = '#0b1221';
    ctx.fillRect(0, 0, w, h);
    GameCanvasRenderers.drawMode7Horizon(ctx, w, h * 0.52, h * 0.84, playheadSec * 40, style, 1, overrides);
    GameCanvasRenderers.drawGroundTile(ctx, 0, h * 0.84, w, h * 0.16, style, 1, overrides);

    const kfs = spec.keyframes;
    let active = kfs[0];
    for (let i = 0; i < kfs.length; i++) {
      if (kfs[i].timeSec <= playheadSec) active = kfs[i];
    }
    if (active) {
      const shake = active.effect === 'shake' ? Math.sin(playheadSec * 45) * 4 : 0;
      GameCanvasRenderers.drawBowoCharacter(
        ctx,
        active.xNorm * w + shake,
        active.yNorm * h,
        28,
        style,
        active.pose,
        1,
        playheadSec,
        true,
        0.25,
        -0.15,
        overrides
      );
    }
    if (spec.weather === 'Hujan') {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const wi = Math.max(1, Math.floor(w));
      const hi = Math.max(1, Math.floor(h));
      for (let i = 0; i < 18; i++) {
        const rx = (i * 39 + Math.floor(playheadSec * 220)) % wi;
        const ry = (i * 29 + Math.floor(playheadSec * 420)) % hi;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 14);
      }
      ctx.stroke();
    }
  },

  drawMesh3DPreviewCanvas(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    mesh: GeneratedMesh3DSpec,
    yawRad: number
  ): void {
    ctx.fillStyle = '#070d19';
    ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5;
    const cy = h * 0.52;
    const scale = Math.min(w, h) * 0.36;
    const cosY = Math.cos(yawRad);
    const sinY = Math.sin(yawRad);

    // Subtle reference turntable ground grid (low-cost 6-line batch)
    const gridY = -0.95;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let g = -2; g <= 2; g++) {
      const u = g * 0.55;
      // Rotate two endpoints on Y=gridY plane
      const ax = -1.1 * cosY - u * sinY;
      const az = -1.1 * sinY + u * cosY;
      const bx = 1.1 * cosY - u * sinY;
      const bz = 1.1 * sinY + u * cosY;
      const pa = 2.8 / (2.8 - az * 0.6);
      const pb = 2.8 / (2.8 - bz * 0.6);
      ctx.moveTo(cx + ax * scale * pa, cy - gridY * scale * pa);
      ctx.lineTo(cx + bx * scale * pb, cy - gridY * scale * pb);

      const cx0 = u * cosY + 1.1 * sinY;
      const cz0 = u * sinY - 1.1 * cosY;
      const dx0 = u * cosY - 1.1 * sinY;
      const dz0 = u * sinY + 1.1 * cosY;
      const pc = 2.8 / (2.8 - cz0 * 0.6);
      const pd = 2.8 / (2.8 - dz0 * 0.6);
      ctx.moveTo(cx + cx0 * scale * pc, cy - gridY * scale * pc);
      ctx.lineTo(cx + dx0 * scale * pd, cy - gridY * scale * pd);
    }
    ctx.stroke();

    const verts = mesh.vertices;
    const tris = mesh.triangles;
    const vCount = verts.length;
    const tCount = tris.length;
    if (vCount === 0 || tCount === 0) return;

    ensureMeshScratch(vCount, tCount);

    // 1. Transform vertices once into typed scratch arrays
    for (let i = 0; i < vCount; i++) {
      const v = verts[i];
      const rx = v.x * cosY - v.z * sinY;
      const ry = v.y;
      const rz = v.x * sinY + v.z * cosY;
      meshRotX[i] = rx;
      meshRotY[i] = ry;
      meshRotZ[i] = rz;
      const persp = 2.8 / Math.max(0.4, 2.8 - rz * 0.6);
      meshScrX[i] = cx + rx * scale * persp;
      meshScrY[i] = cy - ry * scale * persp;
    }

    // 2. Shade triangles & record depth into scratch arrays
    let drawCount = 0;
    for (let i = 0; i < tCount; i++) {
      const tri = tris[i];
      if (
        tri.a < 0 || tri.a >= vCount ||
        tri.b < 0 || tri.b >= vCount ||
        tri.c < 0 || tri.c >= vCount
      ) {
        continue;
      }
      const r0x = meshRotX[tri.a], r0y = meshRotY[tri.a], r0z = meshRotZ[tri.a];
      const r1x = meshRotX[tri.b], r1y = meshRotY[tri.b], r1z = meshRotZ[tri.b];
      const r2x = meshRotX[tri.c], r2y = meshRotY[tri.c], r2z = meshRotZ[tri.c];

      const ux = r1x - r0x, uy = r1y - r0y, uz = r1z - r0z;
      const vx = r2x - r0x, vy = r2y - r0y, vz = r2z - r0z;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const len = Math.max(1e-4, Math.sqrt(nx * nx + ny * ny + nz * nz));
      // Flip normal toward camera if inward-wound lathe mesh
      const flip = nz < 0 ? -1 : 1;
      const ndl = Math.min(
        1,
        Math.max(0.25, ((nx * flip) / len) * 0.4 + ((ny * flip) / len) * 0.8 + ((nz * flip) / len) * 0.5)
      );
      meshTriZ[drawCount] = (r0z + r1z + r2z) / 3;
      meshTriIdx[drawCount] = i;
      meshTriShades[i] = shadeHexColor(tri.color, 0.45 + 0.55 * ndl, 1);
      drawCount++;
    }

    // 3. In-place insertion sort far-to-near (fast & zero allocations for low-poly <=800 tris)
    for (let i = 1; i < drawCount; i++) {
      const zKey = meshTriZ[i];
      const idxKey = meshTriIdx[i];
      let j = i - 1;
      while (j >= 0 && meshTriZ[j] > zKey) {
        meshTriZ[j + 1] = meshTriZ[j];
        meshTriIdx[j + 1] = meshTriIdx[j];
        j--;
      }
      meshTriZ[j + 1] = zKey;
      meshTriIdx[j + 1] = idxKey;
    }

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 0.8;
    for (let k = 0; k < drawCount; k++) {
      const tIdx = meshTriIdx[k];
      const tri = tris[tIdx];
      ctx.fillStyle = meshTriShades[tIdx];
      ctx.beginPath();
      ctx.moveTo(meshScrX[tri.a], meshScrY[tri.a]);
      ctx.lineTo(meshScrX[tri.b], meshScrY[tri.b]);
      ctx.lineTo(meshScrX[tri.c], meshScrY[tri.c]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
};
