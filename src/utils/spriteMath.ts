export interface SheetDimensions {
  width: number;
  height: number;
  frameSize: number;
  frames: number;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  isEmpty: boolean;
}

export interface PlacementRect {
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export function getTargetSheetDimensions(frames: number, frameSize = 256): SheetDimensions {
  const safeFrames = Math.max(1, Math.round(frames));
  const safeSize = Math.max(16, Math.round(frameSize));
  return {
    frames: safeFrames,
    frameSize: safeSize,
    width: safeFrames * safeSize,
    height: safeSize,
  };
}

export function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Checks whether a pixel belongs to an opaque solid or checkerboard background.
 * Supports arbitrary corner background color + standard light/grey checkerboard cells.
 */
export function isBackgroundPixel(
  r: number,
  g: number,
  b: number,
  a: number,
  cornerSamples: Array<[number, number, number]>,
  tolerance = 36
): boolean {
  if (a < 16) return true;

  for (const [cr, cg, cb] of cornerSamples) {
    if (colorDistance(r, g, b, cr, cg, cb) <= tolerance) {
      return true;
    }
  }

  // Detect near-white or neutral light checkerboard squares common in AI outputs
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const isNeutral = maxC - minC <= 10;
  if (isNeutral && cornerSamples.some(([cr, cg, cb]) => Math.max(cr, cg, cb) - Math.min(cr, cg, cb) <= 12 && cr >= 180)) {
    if (r >= 195 && g >= 195 && b >= 195) {
      return true;
    }
  }

  return false;
}

export function computeContentBounds(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 20
): BoundingBox {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = rgba[(y * width + x) * 4 + 3];
      if (alpha >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return {
      minX: 0,
      minY: 0,
      maxX: 0,
      maxY: 0,
      width: 0,
      height: 0,
      isEmpty: true,
    };
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
    isEmpty: false,
  };
}

/**
 * Places a cropped sprite frame into a square 256x256 frame:
 * - Preserves aspect ratio
 * - Fills targetRatio (default 84%) of frame height unless width-constrained
 * - Horizontally centered
 * - Feet aligned to bottom edge (with 2px margin for crisp outline)
 */
export function computeTargetPlacement(
  srcWidth: number,
  srcHeight: number,
  frameSize = 256,
  targetFillRatio = 0.84,
  bottomMargin = 2
): PlacementRect {
  if (srcWidth <= 0 || srcHeight <= 0) {
    return { dx: 0, dy: 0, dw: frameSize, dh: frameSize };
  }

  const maxH = Math.max(1, Math.round((frameSize - bottomMargin) * targetFillRatio));
  const maxW = Math.max(1, Math.round(frameSize * 0.92));

  const scale = Math.min(maxW / srcWidth, maxH / srcHeight);
  const dw = Math.max(1, Math.round(srcWidth * scale));
  const dh = Math.max(1, Math.round(srcHeight * scale));

  const dx = Math.round((frameSize - dw) / 2);
  const dy = Math.max(0, frameSize - bottomMargin - dh);

  return { dx, dy, dw, dh };
}

/**
 * Flood-fills from the outer border of an RGBA buffer to clear solid or
 * checkerboard exterior backgrounds without erasing interior light/white pixels
 * (such as sheep wool, cow spots, or rabbit fur) protected by outlines.
 */
export function stripExteriorBackground(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 36
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  if (width <= 0 || height <= 0) return out;

  const getPixel = (x: number, y: number): [number, number, number, number] => {
    const idx = (y * width + x) * 4;
    return [out[idx], out[idx + 1], out[idx + 2], out[idx + 3]];
  };

  // Sample corners to determine exterior background palette
  const corners: Array<[number, number, number]> = [];
  const samplePoints: Array<[number, number]> = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [Math.floor(width / 2), height - 1],
  ];

  let transparentCount = 0;
  for (const [sx, sy] of samplePoints) {
    const [r, g, b, a] = getPixel(sx, sy);
    if (a < 16) {
      transparentCount++;
    } else {
      corners.push([r, g, b]);
    }
  }

  // If image already has true alpha transparency on borders, keep intact
  if (transparentCount === samplePoints.length) {
    return out;
  }

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    const pos = y * width + x;
    if (visited[pos]) return;
    const idx = pos * 4;
    if (isBackgroundPixel(out[idx], out[idx + 1], out[idx + 2], out[idx + 3], corners, tolerance)) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    out[pos * 4 + 3] = 0;

    const x = pos % width;
    const y = (pos - x) / width;

    if (x > 0) tryEnqueue(x - 1, y);
    if (x + 1 < width) tryEnqueue(x + 1, y);
    if (y > 0) tryEnqueue(x, y - 1);
    if (y + 1 < height) tryEnqueue(x, y + 1);
  }

  return out;
}

