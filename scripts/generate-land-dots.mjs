import fs from "node:fs";
import path from "node:path";

const URL = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-50m.json";
const OUT = path.join(process.cwd(), "src", "data", "landDots.json");

function decodeArcs(topo) {
  const [sx, sy] = topo.transform.scale;
  const [tx, ty] = topo.transform.translate;
  return topo.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * sx + tx, y * sy + ty];
    });
  });
}

function stitchRing(arcIndices, decodedArcs) {
  const ring = [];
  for (const idx of arcIndices) {
    const rev = idx < 0;
    const raw = decodedArcs[rev ? ~idx : idx];
    const pts = rev ? [...raw].reverse() : raw;
    for (let i = ring.length > 0 ? 1 : 0; i < pts.length; i++) {
      ring.push(pts[i]);
    }
  }
  return ring;
}

function computeBBox(ring) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

function pointInRing(px, py, ring, bbox) {
  if (px < bbox.minX || px > bbox.maxX || py < bbox.minY || py > bbox.maxY) {
    return false;
  }
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    // Skip antimeridian wrap edges
    if (Math.abs(xi - xj) > 180) continue;
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function extractPolygons(geometry, decodedArcs, out) {
  if (!geometry) return;
  if (geometry.type === "GeometryCollection") {
    for (const g of geometry.geometries) extractPolygons(g, decodedArcs, out);
  } else if (geometry.type === "Polygon") {
    const rings = geometry.arcs.map((r) => {
      const pts = stitchRing(r, decodedArcs);
      return { pts, bbox: computeBBox(pts) };
    });
    if (rings.length > 0 && rings[0].pts.length >= 3) {
      out.push({ outer: rings[0], holes: rings.slice(1) });
    }
  } else if (geometry.type === "MultiPolygon") {
    for (const polyArcs of geometry.arcs) {
      const rings = polyArcs.map((r) => {
        const pts = stitchRing(r, decodedArcs);
        return { pts, bbox: computeBBox(pts) };
      });
      if (rings.length > 0 && rings[0].pts.length >= 3) {
        out.push({ outer: rings[0], holes: rings.slice(1) });
      }
    }
  }
}

async function main() {
  console.log(`Fetching ${URL} ...`);
  const res = await fetch(URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch world-atlas: ${res.status} ${res.statusText}`);
  }
  const topo = await res.json();
  const decodedArcs = decodeArcs(topo);
  const polygons = [];
  extractPolygons(topo.objects.land, decodedArcs, polygons);

  // Merge polygons inside same outer bbox for slightly faster check
  const dots = [];
  let row = 0;
  for (let lat = -58; lat <= 80.001; lat += 1.7, row++) {
    const latRad = (lat * Math.PI) / 180;
    const count = Math.max(1, Math.round((360 * Math.cos(latRad)) / 1.7));
    const step = 360 / count;
    const offset = (row % 2) * (step / 2);

    // Pre-filter polygons whose latitude bbox spans this row
    const rowPolys = polygons.filter(
      (p) => lat >= p.outer.bbox.minY && lat <= p.outer.bbox.maxY
    );

    for (let j = 0; j < count; j++) {
      let lon = -180 + j * step + offset;
      if (lon > 180) lon -= 360;

      let onLand = false;
      for (const poly of rowPolys) {
        if (pointInRing(lon, lat, poly.outer.pts, poly.outer.bbox)) {
          let inHole = false;
          for (const hole of poly.holes) {
            if (pointInRing(lon, lat, hole.pts, hole.bbox)) {
              inHole = true;
              break;
            }
          }
          if (!inHole) {
            onLand = true;
            break;
          }
        }
      }

      if (onLand) {
        dots.push(Math.round(lon * 10), Math.round(lat * 10));
      }
    }
  }

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(dots));
  console.log(
    `Wrote ${dots.length / 2} land dots (${dots.length} ints, ${(
      fs.statSync(OUT).size / 1024
    ).toFixed(1)} KB) to ${OUT}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
