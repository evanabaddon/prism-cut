import * as THREE from "three";

/**
 * Procedural Painterly Canvas2D Texture Library (Zero external image files, 100% deterministic)
 * Gives every 3D surface tactile hand-painted richness (wood grain, stucco plaster, brick,
 * stone path, patterned tile, woven rug) instead of flat untextured solids.
 */

function makeRng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const cache = new Map<string, THREE.CanvasTexture>();

function createCachedTexture(
  key: string,
  size: number,
  repeatX: number,
  repeatY: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const existing = cache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

export function getWoodPlankTexture(baseHex = "#4B2E1E", darkHex = "#2A1810"): THREE.CanvasTexture {
  return createCachedTexture(`wood-${baseHex}-${darkHex}`, 512, 3, 3, (ctx, w, h) => {
    const rand = makeRng(101);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    const planks = 6;
    const ph = h / planks;
    for (let i = 0; i < planks; i++) {
      const y0 = i * ph;
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,215,175,0.06)" : "rgba(0,0,0,0.09)";
      ctx.fillRect(0, y0, w, ph);

      // Painted organic wood grain strokes
      for (let g = 0; g < 26; g++) {
        const gy = y0 + rand() * ph;
        ctx.strokeStyle = rand() > 0.5 ? "rgba(255,220,185,0.07)" : "rgba(18,10,6,0.16)";
        ctx.lineWidth = 1 + rand() * 2.5;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(
          w * 0.33,
          gy + (rand() - 0.5) * 6,
          w * 0.66,
          gy + (rand() - 0.5) * 6,
          w,
          gy
        );
        ctx.stroke();
      }

      // Plank seams
      ctx.fillStyle = darkHex;
      ctx.fillRect(0, y0, w, 3);
      const jointX = Math.floor(rand() * w);
      ctx.fillRect(jointX, y0, 3, ph);
    }
  });
}

export function getPlasterWallTexture(baseHex = "#1A2238", accentHex = "#293556"): THREE.CanvasTexture {
  return createCachedTexture(`plaster-${baseHex}-${accentHex}`, 512, 2, 2, (ctx, w, h) => {
    const rand = makeRng(202);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, accentHex);
    grad.addColorStop(1, baseHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Painterly gouache dabs for subtle wall depth
    for (let i = 0; i < 420; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 10 + rand() * 44;
      ctx.fillStyle =
        rand() > 0.5
          ? `rgba(255, 245, 230, ${0.015 + rand() * 0.025})`
          : `rgba(5, 10, 22, ${0.025 + rand() * 0.045})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.65, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getBrickWallTexture(baseHex = "#4A2520", mortarHex = "#241413"): THREE.CanvasTexture {
  return createCachedTexture(`brick-${baseHex}-${mortarHex}`, 512, 3, 2, (ctx, w, h) => {
    const rand = makeRng(303);
    ctx.fillStyle = mortarHex;
    ctx.fillRect(0, 0, w, h);

    const rows = 10;
    const cols = 5;
    const bh = h / rows;
    const bw = w / cols;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * bw + offset + 3;
        const by = r * bh + 3;
        const shade = (rand() - 0.5) * 26;
        ctx.fillStyle = baseHex;
        ctx.fillRect(bx, by, bw - 6, bh - 6);
        ctx.fillStyle =
          shade > 0
            ? `rgba(255, 210, 170, ${shade / 200})`
            : `rgba(10, 5, 5, ${-shade / 160})`;
        ctx.fillRect(bx, by, bw - 6, bh - 6);
      }
    }
  });
}

export function getStoneGroundTexture(baseHex = "#2A2438", pebbleHex = "#4B3F5E"): THREE.CanvasTexture {
  return createCachedTexture(`stone-${baseHex}-${pebbleHex}`, 512, 4, 4, (ctx, w, h) => {
    const rand = makeRng(404);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Painted earthy brush mottling
    for (let i = 0; i < 360; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const rx = 8 + rand() * 28;
      const ry = 6 + rand() * 18;
      ctx.fillStyle =
        rand() > 0.45
          ? `rgba(255, 232, 195, ${0.03 + rand() * 0.04})`
          : `rgba(8, 6, 18, ${0.05 + rand() * 0.08})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp painted gravel speckles
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = rand() > 0.5 ? pebbleHex : "rgba(255,240,210,0.14)";
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 1.5 + rand() * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getTileFloorTexture(aHex = "#261B18", bHex = "#34241F"): THREE.CanvasTexture {
  return createCachedTexture(`tile-${aHex}-${bHex}`, 512, 4, 4, (ctx, w, h) => {
    const rand = makeRng(505);
    const n = 4;
    const s = w / n;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? aHex : bHex;
        ctx.fillRect(c * s, r * s, s, s);
        ctx.strokeStyle = "rgba(10,6,6,0.45)";
        ctx.lineWidth = 3;
        ctx.strokeRect(c * s + 1.5, r * s + 1.5, s - 3, s - 3);
      }
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = `rgba(255,230,190,${0.015 + rand() * 0.02})`;
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 4 + rand() * 16, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}
