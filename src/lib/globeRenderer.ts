import type { GlobePin } from "@/data/arkaContent";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ArcData {
  points: Vec3[];
}

export interface GlobeGeometry {
  dots: Float32Array; // interleaved x, y, z unit vectors
  dotCount: number;
  pins: { label: string; v: Vec3 }[];
  arcs: ArcData[];
}

export interface GlobeDrawOptions {
  width: number;
  height: number;
  cx: number;
  cy: number;
  radius: number;
  uv: number;
  viewLonDeg: number;
  tiltDeg: number;
  elapsedSec: number;
  introAlpha: number;
  labelSizePx: number;
  reducedMotion: boolean;
  fontFamily: string;
}

const DEG2RAD = Math.PI / 180;
const ARC_STEPS = 56; // 57 points

function latLonToVec3(latDeg: number, lonDeg: number): Vec3 {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  const cl = Math.cos(lat);
  return {
    x: cl * Math.sin(lon),
    y: Math.sin(lat),
    z: cl * Math.cos(lon),
  };
}

function slerpElevated(a: Vec3, b: Vec3, steps: number): Vec3[] {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  const omega = Math.acos(dot);
  const sinO = Math.sin(omega);
  const liftAmp = 0.07 + (0.42 * omega) / Math.PI;
  const pts: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let x: number;
    let y: number;
    let z: number;
    if (sinO < 1e-5) {
      x = a.x;
      y = a.y;
      z = a.z;
    } else {
      const s0 = Math.sin((1 - t) * omega) / sinO;
      const s1 = Math.sin(t * omega) / sinO;
      x = s0 * a.x + s1 * b.x;
      y = s0 * a.y + s1 * b.y;
      z = s0 * a.z + s1 * b.z;
    }
    const lift = 1 + liftAmp * Math.sin(Math.PI * t);
    pts.push({ x: x * lift, y: y * lift, z: z * lift });
  }
  return pts;
}

export function buildGlobeGeometry(
  rawFlatCoords: number[],
  pins: GlobePin[],
  arcPairs: [number, number][]
): GlobeGeometry {
  const dotCount = Math.floor(rawFlatCoords.length / 2);
  const dots = new Float32Array(dotCount * 3);
  for (let i = 0; i < dotCount; i++) {
    const lon = (rawFlatCoords[i * 2] / 10) * DEG2RAD;
    const lat = (rawFlatCoords[i * 2 + 1] / 10) * DEG2RAD;
    const cl = Math.cos(lat);
    dots[i * 3] = cl * Math.sin(lon);
    dots[i * 3 + 1] = Math.sin(lat);
    dots[i * 3 + 2] = cl * Math.cos(lon);
  }

  const pinVecs = pins.map((p) => ({
    label: p.label,
    v: latLonToVec3(p.lat, p.lon),
  }));

  const arcs: ArcData[] = arcPairs.map(([ia, ib]) => ({
    points: slerpElevated(pinVecs[ia].v, pinVecs[ib].v, ARC_STEPS),
  }));

  return { dots, dotCount, pins: pinVecs, arcs };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function rotatePoint(
  vx: number,
  vy: number,
  vz: number,
  cosL: number,
  sinL: number,
  cosT: number,
  sinT: number
): Vec3 {
  // Rotate about Y by -viewLon
  const x1 = vx * cosL - vz * sinL;
  const z1 = vx * sinL + vz * cosL;
  // Rotate about X by tilt (positive leans north pole toward viewer +z)
  const y2 = vy * cosT - z1 * sinT;
  const z2 = vy * sinT + z1 * cosT;
  return { x: x1, y: y2, z: z2 };
}

const bucketX: number[][] = [[], [], [], [], []];
const bucketY: number[][] = [[], [], [], [], []];
const bucketR: number[][] = [[], [], [], [], []];

export function drawGlobe(
  ctx: CanvasRenderingContext2D,
  geo: GlobeGeometry,
  opts: GlobeDrawOptions
): void {
  const {
    width,
    height,
    cx,
    cy,
    radius: R,
    uv,
    viewLonDeg,
    tiltDeg,
    elapsedSec,
    introAlpha,
    labelSizePx,
    reducedMotion,
    fontFamily,
  } = opts;

  ctx.clearRect(0, 0, width, height);
  if (introAlpha <= 0.002 || R <= 2) return;

  const lonRad = viewLonDeg * DEG2RAD;
  const tiltRad = tiltDeg * DEG2RAD;
  const cosL = Math.cos(lonRad);
  const sinL = Math.sin(lonRad);
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);

  ctx.save();
  ctx.globalAlpha = introAlpha;

  // 1. Haze and rim glow
  const hazeGrad = ctx.createRadialGradient(
    cx - 0.05 * R,
    cy + 0.08 * R,
    0.9 * R,
    cx - 0.05 * R,
    cy + 0.08 * R,
    1.5 * R
  );
  hazeGrad.addColorStop(0, "rgba(47,99,255,0.55)");
  hazeGrad.addColorStop(0.12, "rgba(90,128,255,0.32)");
  hazeGrad.addColorStop(0.4, "rgba(169,188,255,0.16)");
  hazeGrad.addColorStop(1, "rgba(238,242,255,0)");
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Sphere body
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  const bodyGrad = ctx.createRadialGradient(
    cx + 0.3 * R,
    cy - 0.42 * R,
    0.05 * R,
    cx + 0.1 * R,
    cy - 0.15 * R,
    1.25 * R
  );
  bodyGrad.addColorStop(0, "#ffffff");
  bodyGrad.addColorStop(0.55, "#f6f8ff");
  bodyGrad.addColorStop(0.85, "#e8eeff");
  bodyGrad.addColorStop(1, "#d5dfff");
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // 3. Inner shading (clipped to sphere)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  const innerLimb = ctx.createRadialGradient(cx, cy, 0.8 * R, cx, cy, R);
  innerLimb.addColorStop(0, "rgba(47,99,255,0)");
  innerLimb.addColorStop(0.75, "rgba(47,99,255,0.10)");
  innerLimb.addColorStop(1, "rgba(47,99,255,0.42)");
  ctx.fillStyle = innerLimb;
  ctx.fillRect(cx - R - 2, cy - R - 2, R * 2 + 4, R * 2 + 4);

  const blGrad = ctx.createLinearGradient(
    cx - 0.8 * R,
    cy + 0.8 * R,
    cx + 0.2 * R,
    cy - 0.2 * R
  );
  blGrad.addColorStop(0, "rgba(47,99,255,0.30)");
  blGrad.addColorStop(1, "rgba(47,99,255,0)");
  ctx.fillStyle = blGrad;
  ctx.fillRect(cx - R - 2, cy - R - 2, R * 2 + 4, R * 2 + 4);

  // 4. Land dots in 5 depth buckets
  for (let b = 0; b < 5; b++) {
    bucketX[b].length = 0;
    bucketY[b].length = 0;
    bucketR[b].length = 0;
  }

  const baseDotR = Math.max(0.9, 1.75 * uv);
  const dots = geo.dots;
  for (let i = 0; i < geo.dotCount; i++) {
    const idx = i * 3;
    const vx = dots[idx];
    const vy = dots[idx + 1];
    const vz = dots[idx + 2];

    const x1 = vx * cosL - vz * sinL;
    const z1 = vx * sinL + vz * cosL;
    const z2 = vy * sinT + z1 * cosT;
    if (z2 <= 0.02) continue;

    const y2 = vy * cosT - z1 * sinT;
    const b = Math.min(4, Math.floor(z2 * 5.5));
    const dotR = baseDotR * (0.5 + 0.5 * Math.sqrt(z2));
    bucketX[b].push(cx + R * x1);
    bucketY[b].push(cy - R * y2);
    bucketR[b].push(dotR);
  }

  ctx.fillStyle = "#111111";
  for (let b = 0; b < 5; b++) {
    const xs = bucketX[b];
    if (xs.length === 0) continue;
    const ys = bucketY[b];
    const rs = bucketR[b];
    ctx.globalAlpha = introAlpha * (0.22 + b * 0.19);
    ctx.beginPath();
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i];
      const y = ys[i];
      const r = rs[i];
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  ctx.restore(); // end sphere clip

  // 5. Rim + upper highlight arc
  ctx.globalAlpha = introAlpha;
  ctx.lineWidth = Math.max(1, 1.4 * uv);
  ctx.strokeStyle = "rgba(47,99,255,0.38)";
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(1, R - 0.8), -2.4, -0.3);
  ctx.stroke();

  // 6. Great-circle arcs
  ctx.lineWidth = Math.max(1, 1.15 * uv);
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(47,99,255,0.8)";
  for (let i = 0; i < geo.arcs.length; i++) {
    const progress = reducedMotion
      ? 1
      : clamp01((elapsedSec - (1.0 + i * 0.18)) / 1.1);
    if (progress <= 0) continue;
    const pts = geo.arcs[i].points;
    const maxSeg = Math.floor(progress * (pts.length - 1));
    const frac = progress * (pts.length - 1) - maxSeg;

    ctx.beginPath();
    let drawing = false;
    for (let k = 0; k <= Math.min(pts.length - 1, maxSeg + 1); k++) {
      let pt = pts[k];
      if (k === maxSeg + 1) {
        if (frac <= 0.001 || k >= pts.length) break;
        const prev = pts[maxSeg];
        pt = {
          x: prev.x + (pt.x - prev.x) * frac,
          y: prev.y + (pt.y - prev.y) * frac,
          z: prev.z + (pt.z - prev.z) * frac,
        };
      }
      const p = rotatePoint(pt.x, pt.y, pt.z, cosL, sinL, cosT, sinT);
      const visible = p.z > 0 || p.x * p.x + p.y * p.y > 1;
      if (visible) {
        const sx = cx + R * p.x;
        const sy = cy - R * p.y;
        if (!drawing) {
          ctx.moveTo(sx, sy);
          drawing = true;
        } else {
          ctx.lineTo(sx, sy);
        }
      } else {
        drawing = false;
      }
    }
    ctx.stroke();
  }

  // 7. City pins & labels
  const pinR = Math.max(3, 4.6 * uv);
  ctx.font = `500 ${labelSizePx}px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  for (let i = 0; i < geo.pins.length; i++) {
    const pinProgress = reducedMotion
      ? 1
      : clamp01((elapsedSec - (0.8 + i * 0.16)) / 0.6);
    if (pinProgress <= 0) continue;

    const { label, v } = geo.pins[i];
    const p = rotatePoint(v.x, v.y, v.z, cosL, sinL, cosT, sinT);
    const alpha = clamp01(p.z * 5) * pinProgress;
    if (alpha <= 0.01) continue;

    const sx = cx + R * p.x;
    const sy = cy - R * p.y;

    ctx.globalAlpha = introAlpha * alpha;

    // White ring + cobalt dot
    ctx.beginPath();
    ctx.arc(sx, sy, pinR + 1.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sx, sy, pinR, 0, Math.PI * 2);
    ctx.fillStyle = "#2f63ff";
    ctx.fill();

    // Label with subtle letter-spacing (clamped inside canvas bounds when pin is visible)
    const ly = sy - (pinR + 0.55 * labelSizePx);
    const prevLS = (ctx as CanvasRenderingContext2D & { letterSpacing?: string })
      .letterSpacing;
    if (prevLS !== undefined) {
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing =
        "0.05em";
    }
    let lx = sx;
    if (sx >= 0 && sx <= width) {
      const halfW = ctx.measureText(label).width / 2;
      const pad = 8;
      if (width > (halfW + pad) * 2) {
        lx = Math.max(halfW + pad, Math.min(width - halfW - pad, sx));
      }
    }
    ctx.fillStyle = "#111111";
    ctx.fillText(label, lx, ly);
    if (prevLS !== undefined) {
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing =
        prevLS;
    }
  }

  ctx.restore();
}
