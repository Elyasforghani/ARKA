/**
 * Pure deterministic renderer for Arka Machine's scroll-scrubbed
 * ARHPB High-Pressure Briquetting Line scene.
 *
 * Palette:
 * - Pure white backdrop (#ffffff) so giant #e9e9e9 letters (mix-blend-mode: darken) show behind the rig.
 * - Flat #111111 ground band: top edge at 82.9% height until q = 0.77, pulls back to 44.8% by q = 0.93.
 * - Deep navy (#1b2a4a) press housing, industrial steel (#8f99a3) frame, cobalt (#2f63ff) hydraulic cylinders,
 *   #111111 counter-rotating pocketed rollers and conveyor — solid opaque fills so letters never bleed through.
 */

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

export function getBandEdgeRatio(q: number, isPhone: boolean): number {
  const startEdge = isPhone ? 0.8 : 0.829;
  const endEdge = isPhone ? 0.36 : 0.448;
  const pullback = smoothstep((q - 0.77) / 0.16);
  return startEdge + (endEdge - startEdge) * pullback;
}

export function drawMachineScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  qRaw: number,
  isPhone: boolean
): number {
  const q = clamp01(qRaw);
  const bandRatio = getBandEdgeRatio(q, isPhone);
  const bandY = Math.round(height * bandRatio);

  // 1. Pure white sky/studio background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid horizon ticks above the band during pull-back
  const pullback = smoothstep((q - 0.77) / 0.16);

  // 2. Camera framing: zooms out smoothly as the band rises to 44.8%
  // Rig nominal coordinates: origin at (0, 0) = ground center under main press,
  // total width ~ 500 units (from -240 to +260), total height ~ 230 units (upward negative y).
  const targetRigWidth = isPhone
    ? width * (0.95 - 0.17 * pullback) // settles to ~78% on phones
    : width * (0.72 - 0.22 * pullback); // spans ~16% -> 66% (50% width) when pulled back

  const baseScale = targetRigWidth / 500;
  const maxHeightScale = (bandY * 0.78) / 225;
  const scale = pullback > 0.05
    ? baseScale * (1 - 0.08 * pullback) + Math.min(baseScale, maxHeightScale) * (0.08 * pullback)
    : baseScale;
  const clampedScale = Math.min(scale, isPhone ? (width * 0.96) / 500 : (height * 0.86) / 225);

  const rigCenterX = isPhone
    ? width * 0.5
    : width * (0.48 - 0.07 * pullback); // rests slightly left-of-center (~16-66% width)
  const rigGroundY = bandY;

  // 3. Flat near-black ground band (#111111)
  ctx.fillStyle = "#111111";
  ctx.fillRect(0, bandY, width, height - bandY + 2);

  // Phase timings
  const feedPhase = clamp01(q / 0.42);
  const pressPhase = clamp01((q - 0.12) / 0.65);
  const rollerAngle = q * Math.PI * 5.2;
  const beltOffset = (q * 220) % 24;
  const hydroShift = Math.sin(clamp01((q - 0.22) / 0.5) * Math.PI) * 5;

  // Draw the rig in local space (500 x 230, ground at y = 0)
  ctx.save();
  ctx.translate(rigCenterX, rigGroundY);
  ctx.scale(clampedScale, clampedScale);

  // Subtle ground contact shadow strip
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(-236, 0, 488, 6);

  // --- A. Discharge Conveyor (right side) ---
  // Support legs
  ctx.fillStyle = "#1b2a4a";
  ctx.fillRect(88, -56, 8, 56);
  ctx.fillRect(198, -74, 8, 74);
  ctx.fillRect(230, -82, 8, 82);

  // Cross braces
  ctx.strokeStyle = "#2b3b5a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(92, -16);
  ctx.lineTo(202, -52);
  ctx.moveTo(92, -46);
  ctx.lineTo(202, -16);
  ctx.stroke();

  // Angled conveyor truss
  ctx.save();
  ctx.translate(40, -34);
  ctx.rotate(-0.22);

  // Belt bed frame (solid opaque steel + navy)
  ctx.fillStyle = "#111111";
  ctx.fillRect(0, -14, 214, 18);
  ctx.fillStyle = "#6c7682";
  ctx.fillRect(0, -10, 214, 6);

  // Moving cleats along the belt
  ctx.fillStyle = "#2f63ff";
  for (let x = beltOffset; x < 208; x += 24) {
    ctx.fillRect(x, -17, 4, 4);
  }

  // Ejected pillow briquettes riding up the conveyor
  const briquetteCount = 9;
  for (let i = 0; i < briquetteCount; i++) {
    const startT = 0.24 + i * 0.068;
    const prog = (q - startT) / 0.56;
    if (prog < 0 || prog > 1.05) continue;
    const bx = 6 + prog * 200;
    if (bx > 206) continue;
    ctx.fillStyle = i % 3 === 0 ? "#2f63ff" : "#1b2a4a";
    drawPillowBriquette(ctx, bx, -20, 12, 7.5);
  }

  // End pulley wheels
  ctx.fillStyle = "#1b2a4a";
  ctx.beginPath();
  ctx.arc(4, -5, 10, 0, Math.PI * 2);
  ctx.arc(210, -5, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#8f99a3";
  ctx.beginPath();
  ctx.arc(4, -5, 4, 0, Math.PI * 2);
  ctx.arc(210, -5, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Falling briquette at discharge chute (right end of conveyor)
  for (let i = 0; i < 4; i++) {
    const dropStart = 0.58 + i * 0.085;
    const d = (q - dropStart) / 0.14;
    if (d < 0 || d > 1) continue;
    const bx = 246 + d * 12;
    const by = -84 + d * d * 80;
    ctx.fillStyle = "#1b2a4a";
    drawPillowBriquette(ctx, bx, by, 11, 7);
  }

  // Discharge collection bin on ground
  ctx.fillStyle = "#1b2a4a";
  ctx.beginPath();
  ctx.moveTo(222, 0);
  ctx.lineTo(228, -32);
  ctx.lineTo(268, -32);
  ctx.lineTo(274, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2f63ff";
  ctx.fillRect(228, -32, 40, 4);

  // --- B. Drive Gearbox & Motor Block (left side) ---
  ctx.fillStyle = "#111111";
  ctx.fillRect(-232, -16, 128, 16); // heavy base skid

  // Motor housing
  ctx.fillStyle = "#1b2a4a";
  ctx.fillRect(-224, -84, 62, 68);
  // Cooling fins
  ctx.fillStyle = "#2f4166";
  for (let fy = -76; fy < -24; fy += 8) {
    ctx.fillRect(-220, fy, 54, 3);
  }
  // Cobalt motor junction box
  ctx.fillStyle = "#2f63ff";
  ctx.fillRect(-206, -98, 28, 14);

  // Heavy coupling & gearbox
  ctx.fillStyle = "#5f6b78";
  ctx.fillRect(-162, -62, 14, 24);
  ctx.fillStyle = "#1b2a4a";
  ctx.fillRect(-148, -104, 48, 88);
  ctx.fillStyle = "#8f99a3";
  ctx.fillRect(-142, -98, 36, 14);
  // Drive shaft connecting to main press
  ctx.fillStyle = "#111111";
  ctx.fillRect(-100, -78, 14, 18);

  // --- C. Main ARHPB Briquetting Press Tower (center) ---
  // Solid plinth / base plate
  ctx.fillStyle = "#111111";
  ctx.fillRect(-98, -22, 162, 22);

  // Lower discharge chute cavity
  ctx.fillStyle = "#1b2a4a";
  ctx.fillRect(-74, -64, 114, 42);
  // Angled internal chute leading to conveyor
  ctx.fillStyle = "#111111";
  ctx.beginPath();
  ctx.moveTo(-26, -56);
  ctx.lineTo(14, -56);
  ctx.lineTo(44, -30);
  ctx.lineTo(-4, -30);
  ctx.closePath();
  ctx.fill();

  // Rear structural plate (solid dark navy)
  ctx.fillStyle = "#1b2a4a";
  ctx.fillRect(-86, -152, 138, 94);

  // Side vertical frame columns (steel)
  ctx.fillStyle = "#8f99a3";
  ctx.fillRect(-86, -152, 18, 130);
  ctx.fillRect(34, -152, 18, 130);

  // Cobalt hydraulic clamping cylinders (left & right upper jaws)
  ctx.fillStyle = "#2f63ff";
  ctx.fillRect(-94, -124, 12, 34);
  ctx.fillRect(48, -124, 12, 34);
  // Hydraulic piston rods pressing inward
  ctx.fillStyle = "#d9dbe0";
  ctx.fillRect(-82 + hydroShift * 0.5, -112, 14, 10);
  ctx.fillRect(34 - hydroShift * 0.5, -112, 14, 10);

  // Open inspection window background behind rollers
  ctx.fillStyle = "#eef2ff";
  ctx.fillRect(-62, -138, 90, 74);

  // Ore fines cascading from hopper into the nip between rollers
  if (feedPhase > 0.02) {
    const streamH = 26 * Math.min(1, feedPhase * 1.4);
    ctx.fillStyle = "#4d5563";
    ctx.beginPath();
    ctx.moveTo(-24, -152);
    ctx.lineTo(-10, -152);
    ctx.lineTo(-13, -152 + streamH + 20);
    ctx.lineTo(-21, -152 + streamH + 20);
    ctx.closePath();
    ctx.fill();

    // Fine falling particles
    ctx.fillStyle = "#111111";
    for (let p = 0; p < 16; p++) {
      const py = -146 + (((q * 260 + p * 17) % 44));
      const px = -22 + ((p * 7) % 10) + Math.sin(q * 20 + p) * 1.2;
      ctx.fillRect(px, py, 2.2, 2.2);
    }
  }

  // Counter-rotating pocketed briquetting rollers
  const nipX = -17;
  const rollerY = -102;
  const rollerR = 25;
  drawRoller(ctx, nipX - rollerR - 0.5 + hydroShift * 0.25, rollerY, rollerR, rollerAngle);
  drawRoller(ctx, nipX + rollerR + 0.5 - hydroShift * 0.25, rollerY, rollerR, -rollerAngle + Math.PI / 10);

  // Compressed briquette emerging directly below the roller nip
  if (pressPhase > 0.06) {
    for (let i = 0; i < 3; i++) {
      const fall = ((pressPhase * 4.5 + i * 0.33) % 1);
      const by = rollerY + 20 + fall * 26;
      ctx.fillStyle = i === 0 ? "#2f63ff" : "#111111";
      drawPillowBriquette(ctx, nipX, by, 10, 6.5);
    }
  }

  // Upper crosshead beam (solid opaque navy + cobalt stripe)
  ctx.fillStyle = "#1b2a4a";
  ctx.fillRect(-92, -162, 150, 14);
  ctx.fillStyle = "#2f63ff";
  ctx.fillRect(-92, -162, 150, 3);

  // --- D. Feed Hopper (above press tower) ---
  ctx.fillStyle = "#1b2a4a";
  ctx.beginPath();
  ctx.moveTo(-68, -220);
  ctx.lineTo(34, -220);
  ctx.lineTo(6, -162);
  ctx.lineTo(-40, -162);
  ctx.closePath();
  ctx.fill();

  // Hopper steel lip rim
  ctx.fillStyle = "#8f99a3";
  ctx.fillRect(-74, -226, 114, 7);

  // Ore mound rising/feeding inside hopper rim
  const moundH = 18 * (1 - 0.35 * feedPhase) + 6;
  ctx.fillStyle = "#3c434f";
  ctx.beginPath();
  ctx.moveTo(-66, -226);
  ctx.quadraticCurveTo(-17, -226 - moundH, 32, -226);
  ctx.closePath();
  ctx.fill();

  // Highlight stripe & ARKA stencil badge on hopper side
  ctx.fillStyle = "#2f63ff";
  ctx.fillRect(-46, -198, 58, 5);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 10px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ARHPB-05", -17, -180);

  // Hydraulic pressure lines / manifold pipes
  ctx.strokeStyle = "#2f63ff";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-88, -124);
  ctx.lineTo(-88, -172);
  ctx.lineTo(-124, -172);
  ctx.lineTo(-124, -104);
  ctx.stroke();

  // Structural corner bolts on frame columns
  ctx.fillStyle = "#111111";
  for (const bx of [-77, 43]) {
    for (const by of [-144, -120, -90, -56, -30]) {
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Right-side status beacon bar (glows cobalt once compression engages)
  ctx.fillStyle = pressPhase > 0.1 ? "#2f63ff" : "#5f6b78";
  ctx.fillRect(46, -158, 6, 4);

  // Small crisp frame label on plinth
  ctx.fillStyle = "#e9e9e9";
  ctx.font = "500 8px ui-monospace, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`LOAD ${Math.round(45 + 55 * pressPhase)}%`, -88, -10);
  ctx.textAlign = "right";
  ctx.fillText(`${(q * 15).toFixed(1)} T/H`, 54, -10);

  ctx.restore();

  return bandY;
}

function drawRoller(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  angle: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Outer roller rim (#111111)
  ctx.fillStyle = "#111111";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Pocketed teeth notches around circumference
  const pockets = 10;
  ctx.fillStyle = "#8f99a3";
  for (let i = 0; i < pockets; i++) {
    const a = (i / pockets) * Math.PI * 2;
    const px = Math.cos(a) * (r - 2.5);
    const py = Math.sin(a) * (r - 2.5);
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner web
  ctx.fillStyle = "#1b2a4a";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.fill();

  // Spokes so rotation reads crisply
  ctx.strokeStyle = "#8f99a3";
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (r * 0.58), Math.sin(a) * (r * 0.58));
    ctx.stroke();
  }

  // Cobalt center shaft bearing
  ctx.fillStyle = "#2f63ff";
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPillowBriquette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number
): void {
  const rx = w / 2;
  const ry = h / 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}
