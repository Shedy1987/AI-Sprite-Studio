import JSZip from 'jszip';
import type { SpriteSheetSpec } from './spriteCatalog';
import {
  computeContentBounds,
  computeTargetPlacement,
  getTargetSheetDimensions,
  stripExteriorBackground,
} from './spriteMath';

export interface StoredSpriteAsset {
  sheetId: string;
  filename: string;
  dataUrl: string;
  rawImageDataUrl?: string;
  width: number;
  height: number;
  frames: number;
  source: 'gemini' | 'upload';
  modelUsed?: string;
  updatedAt: number;
}

export interface ProcessOptions {
  removeBackground: boolean;
  alignFrames256: boolean;
  tolerance?: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('GÃ¶rsel yÃ¼klenemedi.'));
    img.src = src;
  });
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Dosya okunamadÄ±.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Normalizes any generated or uploaded sprite sheet into a pixel-exact
 * 1536x256 (6 frames) or 1024x256 (4 frames) RGBA PNG with optional
 * exterior background stripping and per-frame 256x256 bottom-center alignment.
 */
export async function processSpriteSheetImage(
  sourceDataUrl: string,
  frames: number,
  options: ProcessOptions
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImage(sourceDataUrl);
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = img.naturalWidth || img.width;
  srcCanvas.height = img.naturalHeight || img.height;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) {
    throw new Error('Canvas 2D baÄŸlamÄ± oluÅŸturulamadÄ±.');
  }

  srcCtx.imageSmoothingEnabled = false;
  srcCtx.drawImage(img, 0, 0);

  if (options.removeBackground) {
    const imgData = srcCtx.getImageData(0, 0, srcCanvas.width, srcCanvas.height);
    const cleaned = stripExteriorBackground(
      imgData.data,
      srcCanvas.width,
      srcCanvas.height,
      options.tolerance ?? 36
    );
    imgData.data.set(cleaned);
    srcCtx.putImageData(imgData, 0, 0);
  }

  const target = getTargetSheetDimensions(frames, 256);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = target.width;
  outCanvas.height = target.height;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Ã‡Ä±ktÄ± canvas baÄŸlamÄ± oluÅŸturulamadÄ±.');
  }
  outCtx.imageSmoothingEnabled = false;
  outCtx.clearRect(0, 0, outCanvas.width, outCanvas.height);

  const sliceW = srcCanvas.width / frames;
  const sliceH = srcCanvas.height;

  for (let i = 0; i < frames; i++) {
    const sx = Math.round(i * sliceW);
    const sw = Math.max(1, Math.round((i + 1) * sliceW) - sx);

    if (!options.alignFrames256) {
      outCtx.drawImage(
        srcCanvas,
        sx,
        0,
        sw,
        sliceH,
        i * 256,
        0,
        256,
        256
      );
      continue;
    }

    const sliceData = srcCtx.getImageData(sx, 0, sw, sliceH);
    const bounds = computeContentBounds(sliceData.data, sw, sliceH, 20);

    if (bounds.isEmpty) {
      outCtx.drawImage(srcCanvas, sx, 0, sw, sliceH, i * 256, 0, 256, 256);
      continue;
    }

    const placement = computeTargetPlacement(bounds.width, bounds.height, 256, 0.84, 2);
    outCtx.drawImage(
      srcCanvas,
      sx + bounds.minX,
      bounds.minY,
      bounds.width,
      bounds.height,
      i * 256 + placement.dx,
      placement.dy,
      placement.dw,
      placement.dh
    );
  }

  return {
    dataUrl: outCanvas.toDataURL('image/png'),
    width: target.width,
    height: target.height,
  };
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface ZipExportOptions {
  groupByCreatureFolder: boolean;
  includePromptsManifest: boolean;
  onlySheetIds?: string[];
  commonStylePrompt: string;
}

export async function buildSpritesZipBlob(
  sheets: SpriteSheetSpec[],
  assetsById: Record<string, StoredSpriteAsset>,
  options: ZipExportOptions
): Promise<{ blob: Blob; fileCount: number }> {
  const zip = new JSZip();
  const allowedIds = options.onlySheetIds ? new Set(options.onlySheetIds) : null;

  let fileCount = 0;
  for (const sheet of sheets) {
    if (allowedIds && !allowedIds.has(sheet.id)) continue;
    const asset = assetsById[sheet.id];
    if (!asset) continue;

    const targetPath = options.groupByCreatureFolder
      ? `${sheet.creatureId}/${sheet.filename}`
      : sheet.filename;

    zip.file(targetPath, dataUrlToUint8Array(asset.dataUrl));
    fileCount++;
  }

  if (options.includePromptsManifest) {
    const manifest = {
      project: 'AI Sprite Studio',
      frameSize: 256,
      exportedAt: new Date().toISOString(),
      readyCount: fileCount,
      totalCatalogCount: sheets.length,
      commonStylePrompt: options.commonStylePrompt,
      sheets: sheets.map((s) => ({
        id: s.id,
        creatureId: s.creatureId,
        filename: s.filename,
        frames: s.frames,
        width: s.width,
        height: s.height,
        status: assetsById[s.id] ? 'ready' : 'pending',
        prompt: s.sheetPrompt,
      })),
    };
    zip.file('prompts-manifest.json', JSON.stringify(manifest, null, 2));
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, fileCount };
}

// IndexedDB persistence so generated/imported sprite sheets survive reloads
const DB_NAME = 'ai-sprite-studio-db';
const STORE_NAME = 'sprites';
const DB_VERSION = 1;

function openSpriteDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB kullanÄ±lamÄ±yor'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'sheetId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB aÃ§Ä±lamadÄ±'));
  });
}

export async function loadAllStoredSprites(): Promise<Record<string, StoredSpriteAsset>> {
  try {
    const db = await openSpriteDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const map: Record<string, StoredSpriteAsset> = {};
        for (const item of req.result as StoredSpriteAsset[]) {
          map[item.sheetId] = item;
        }
        resolve(map);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return {};
  }
}

export async function saveStoredSprite(asset: StoredSpriteAsset): Promise<void> {
  const db = await openSpriteDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(asset);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteStoredSprite(sheetId: string): Promise<void> {
  const db = await openSpriteDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(sheetId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

