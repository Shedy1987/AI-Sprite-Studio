import React, { useEffect, useRef, useState } from 'react';
import { FlipHorizontal2, Grid3X3, Pause, Play, RotateCcw } from 'lucide-react';
import type { SpriteSheetSpec } from '../utils/spriteCatalog';
import type { StoredSpriteAsset } from '../utils/spriteProcessor';

interface SpriteAnimatorProps {
  sheet: SpriteSheetSpec;
  asset?: StoredSpriteAsset;
}

export const SpriteAnimator: React.FC<SpriteAnimatorProps> = ({ sheet, asset }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [fps, setFps] = useState(8);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [tintColor, setTintColor] = useState<string>('');
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  useEffect(() => {
    setCurrentFrame(0);
  }, [sheet.id]);

  useEffect(() => {
    if (!asset?.dataUrl) {
      imageRef.current = null;
      setLoadedSrc(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) {
        imageRef.current = img;
        setLoadedSrc(asset.dataUrl);
      }
    };
    img.src = asset.dataUrl;
    return () => {
      cancelled = true;
    };
  }, [asset?.dataUrl]);

  useEffect(() => {
    if (!isPlaying || !asset?.dataUrl) return;
    const intervalMs = Math.max(50, Math.round(1000 / fps));
    const timer = window.setInterval(() => {
      setCurrentFrame((prev) => (prev + 1) % sheet.frames);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, fps, sheet.frames, asset?.dataUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, 256, 256);
    ctx.imageSmoothingEnabled = false;

    const img = imageRef.current;
    if (img && loadedSrc === asset?.dataUrl) {
      const frameW = img.naturalWidth / sheet.frames;
      const frameH = img.naturalHeight;
      const sx = currentFrame * frameW;

      ctx.save();
      if (flipX) {
        ctx.translate(256, 0);
        ctx.scale(-1, 1);
      }

      if (tintColor) {
        const off = document.createElement('canvas');
        off.width = 256;
        off.height = 256;
        const offCtx = off.getContext('2d');
        if (offCtx) {
          offCtx.imageSmoothingEnabled = false;
          offCtx.drawImage(img, sx, 0, frameW, frameH, 0, 0, 256, 256);
          offCtx.globalCompositeOperation = 'multiply';
          offCtx.fillStyle = tintColor;
          offCtx.fillRect(0, 0, 256, 256);
          offCtx.globalCompositeOperation = 'destination-in';
          offCtx.drawImage(img, sx, 0, frameW, frameH, 0, 0, 256, 256);
          ctx.drawImage(off, 0, 0);
        }
      } else {
        ctx.drawImage(img, sx, 0, frameW, frameH, 0, 0, 256, 256);
      }
      ctx.restore();
    }

    if (showGrid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(128, 0);
      ctx.lineTo(128, 256);
      ctx.moveTo(0, 128);
      ctx.lineTo(256, 128);
      ctx.stroke();

      // 80% height guideline (top = 51px, bottom = 256px)
      ctx.strokeStyle = 'rgba(21, 128, 61, 0.35)';
      ctx.beginPath();
      ctx.moveTo(0, 51);
      ctx.lineTo(256, 51);
      ctx.stroke();
      ctx.restore();
    }
  }, [asset?.dataUrl, loadedSrc, currentFrame, flipX, showGrid, tintColor, sheet.frames]);

  const isPetVariant = sheet.creatureId === 'cat_pet' || sheet.creatureId === 'dog_pet';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          Kare {currentFrame + 1}/{sheet.frames} · 256×256 px
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying((v) => !v)}
            disabled={!asset}
            aria-label={isPlaying ? 'Animasyonu duraklat' : 'Animasyonu oynat'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Duraklat' : 'Oynat'}
          </button>

          <button
            type="button"
            onClick={() => setFlipX((v) => !v)}
            aria-pressed={flipX}
            aria-label="Yatay çevir (sola bakış)"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              flipX
                ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            Sola Çevir
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            aria-pressed={showGrid}
            aria-label="256x256 kılavuz çizgilerini göster"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showGrid
                ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            Kılavuz
          </button>
        </div>
      </div>

      <div className="relative flex items-center justify-center rounded-lg border border-slate-200 checkerboard-bg p-4 min-h-[288px]">
        <canvas
          ref={canvasRef}
          width={256}
          height={256}
          data-testid="sprite-animator-canvas"
          className="w-[256px] h-[256px] pixelated-canvas border border-slate-300/80 bg-transparent"
        />
        {!asset && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-medium text-slate-700">
              {sheet.filename} henüz oluşturulmadı
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-[240px]">
              Sağ panelden Gemini ile üretin veya elinizdeki görseli yükleyin.
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div className="flex items-center gap-3">
          <label htmlFor="fps-range" className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Hız ({fps} fps)
          </label>
          <input
            id="fps-range"
            type="range"
            min={2}
            max={16}
            value={fps}
            onChange={(e) => setFps(Number(e.target.value))}
            className="w-28 accent-emerald-700 cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {Array.from({ length: sheet.frames }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setCurrentFrame(idx);
              }}
              aria-label={`Kare ${idx + 1}`}
              className={`w-7 h-7 text-xs font-mono tabular-nums rounded border cursor-pointer transition-colors ${
                currentFrame === idx
                  ? 'border-emerald-700 bg-emerald-700 text-white font-semibold'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>

        {isPetVariant && (
          <div className="flex items-center gap-2">
            <label htmlFor="pet-tint-input" className="text-xs text-slate-600 whitespace-nowrap">
              Tüy Rengi Önizleme:
            </label>
            <input
              id="pet-tint-input"
              type="color"
              value={tintColor || '#d97706'}
              onChange={(e) => setTintColor(e.target.value)}
              className="w-7 h-7 rounded border border-slate-200 cursor-pointer p-0.5 bg-white"
            />
            {tintColor && (
              <button
                type="button"
                onClick={() => setTintColor('')}
                aria-label="Tüy rengi önizlemesini sıfırla"
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Sıfırla
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
