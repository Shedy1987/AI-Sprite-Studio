import React, { useState } from 'react';
import { Archive, FolderTree, Sparkles, Square, Upload } from 'lucide-react';
import {
  ALL_SPRITE_SHEETS,
  type CreatureCategory,
  type SpriteSheetSpec,
} from '../utils/spriteCatalog';
import type { StoredSpriteAsset } from '../utils/spriteProcessor';

interface BulkZipPanelProps {
  assetsById: Record<string, StoredSpriteAsset>;
  errorsById: Record<string, string>;
  hasApiKey: boolean | null;
  isBatchRunning: boolean;
  batchProgress: { done: number; total: number; currentFilename?: string } | null;
  onStartBatch: (sheets: SpriteSheetSpec[]) => void;
  onStopBatch: () => void;
  onBulkFileImport: (files: FileList) => Promise<{ matched: number; unmatched: string[] }>;
  onDownloadZip: (options: { groupByCreatureFolder: boolean; includePromptsManifest: boolean }) => void;
}

export const BulkZipPanel: React.FC<BulkZipPanelProps> = ({
  assetsById,
  errorsById,
  hasApiKey,
  isBatchRunning,
  batchProgress,
  onStartBatch,
  onStopBatch,
  onBulkFileImport,
  onDownloadZip,
}) => {
  const [groupByFolder, setGroupByFolder] = useState(false);
  const [includeManifest, setIncludeManifest] = useState(true);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const readyCount = Object.keys(assetsById).length;
  const errorEntries = Object.entries(errorsById);

  const getPendingByCategory = (cat?: CreatureCategory) =>
    ALL_SPRITE_SHEETS.filter((s) => (!cat || s.category === cat) && !assetsById[s.id]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const result = await onBulkFileImport(files);
    if (result.unmatched.length > 0) {
      setImportNotice(
        `${result.matched} dosya eşleştirildi ve 256×256 şeffaf PNG olarak işlendi. Eşleşmeyenler: ${result.unmatched.join(', ')}`
      );
    } else {
      setImportNotice(
        `${result.matched} dosya otomatik eşleştirildi, arka planı temizlendi ve 256×256 kare hizalaması tamamlandı.`
      );
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-6 flex flex-col gap-6">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-xl font-semibold text-slate-900">Toplu Üretim, Dosya Eşleştirme ve ZIP Paketi</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Tüm 58 sprite sayfasını Gemini API ile sırayla üretin veya dışarıdan aldığınız dosyaları sürükleyip bırakarak tek ZIP paketine dönüştürün.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gemini API Batch Queue */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">1. Gemini API ile Toplu Üretim</h3>
            <p className="text-xs text-slate-500 mt-1">
              {hasApiKey === false
                ? 'Sunucuda ücretli GEMINI_API_KEY tanımlı değil. Settings > Secrets panelinden ücretli anahtar eklediğinizde toplu üretim çalışır.'
                : 'Seçtiğiniz kategorideki eksik sayfalar sırayla üretilir ve otomatik olarak 256×256 şeffaf PNG formatına dönüştürülür.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isBatchRunning || getPendingByCategory().length === 0}
              onClick={() => onStartBatch(getPendingByCategory())}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Tüm Eksikleri Üret ({getPendingByCategory().length})
            </button>

            <button
              type="button"
              disabled={isBatchRunning || getPendingByCategory('farm_wild').length === 0}
              onClick={() => onStartBatch(getPendingByCategory('farm_wild'))}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Çiftlik & Vahşi ({getPendingByCategory('farm_wild').length})
            </button>

            <button
              type="button"
              disabled={isBatchRunning || getPendingByCategory('pet_variant').length === 0}
              onClick={() => onStartBatch(getPendingByCategory('pet_variant'))}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Evcil Varyantlar ({getPendingByCategory('pet_variant').length})
            </button>

            <button
              type="button"
              disabled={isBatchRunning || getPendingByCategory('ambient').length === 0}
              onClick={() => onStartBatch(getPendingByCategory('ambient'))}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Küçük Canlılar ({getPendingByCategory('ambient').length})
            </button>
          </div>

          {isBatchRunning && batchProgress && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-medium text-emerald-900">
                <span>İşleniyor: {batchProgress.currentFilename || '...'}</span>
                <span className="font-mono tabular-nums">
                  {batchProgress.done}/{batchProgress.total}
                </span>
              </div>
              <div className="w-full h-2 bg-emerald-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-700 transition-all"
                  style={{
                    width: `${Math.round((batchProgress.done / Math.max(1, batchProgress.total)) * 100)}%`,
                  }}
                />
              </div>
              <button
                type="button"
                onClick={onStopBatch}
                className="self-end inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-white border border-red-200 rounded hover:bg-red-50 cursor-pointer"
              >
                <Square className="w-3 h-3" />
                Kuyruğu Durdur
              </button>
            </div>
          )}

          {errorEntries.length > 0 && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 max-h-36 overflow-y-auto">
              <p className="font-semibold mb-1">Son Üretim Hataları ({errorEntries.length}):</p>
              <ul className="space-y-1">
                {errorEntries.slice(0, 6).map(([id, msg]) => (
                  <li key={id}>
                    <span className="font-mono font-medium">{id}:</span> {msg}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Bulk Drag & Drop Importer + ZIP Packager */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">2. Toplu Görsel Yükle & ZIP Oluştur</h3>
            <p className="text-xs text-slate-500 mt-1">
              Örn. <span className="font-mono">cow_walk.png</span>, <span className="font-mono">fox_idle.png</span> adlı görselleri sürükleyin; arka planları temizlenip <span className="font-mono">256×256</span> karelere oturtulur.
            </p>
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFiles(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-emerald-700 bg-emerald-50'
                : 'border-slate-300 bg-slate-50/70 hover:bg-slate-50'
            }`}
          >
            <Upload className="w-5 h-5 text-slate-500" />
            <span className="text-xs font-medium text-slate-700">
              PNG/JPG sprite dosyalarını buraya sürükleyin veya seçin
            </span>
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>

          {importNotice && (
            <p className="text-xs text-slate-700 bg-slate-100 border border-slate-200 rounded-md px-3 py-2">
              {importNotice}
            </p>
          )}

          <div className="border-t border-slate-200 pt-4 flex flex-col gap-3">
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={groupByFolder}
                onChange={(e) => setGroupByFolder(e.target.checked)}
                className="rounded border-slate-300 accent-emerald-700"
              />
              <FolderTree className="w-3.5 h-3.5 text-slate-500" />
              <span>ZIP içinde hayvan klasörlerine ayır (ör. cow/cow_walk.png)</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeManifest}
                onChange={(e) => setIncludeManifest(e.target.checked)}
                className="rounded border-slate-300 accent-emerald-700"
              />
              <span>prompts-manifest.json dosyasını ZIP içine ekle</span>
            </label>

            <button
              type="button"
              onClick={() =>
                onDownloadZip({
                  groupByCreatureFolder: groupByFolder,
                  includePromptsManifest: includeManifest,
                })
              }
              className="mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
            >
              <Archive className="w-4 h-4" />
              ZIP Arşivini İndir ({readyCount}/{ALL_SPRITE_SHEETS.length} görsel hazır)
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
