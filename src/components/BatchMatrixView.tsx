import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Play, Sparkles, Upload } from 'lucide-react';
import {
  ALL_SPRITE_SHEETS,
  composeFullPrompt,
  getCategoryLabelTr,
  type SpriteSheetSpec,
} from '../utils/spriteCatalog';
import type { StoredSpriteAsset } from '../utils/spriteProcessor';

interface BatchMatrixViewProps {
  assetsById: Record<string, StoredSpriteAsset>;
  errorsById: Record<string, string>;
  generatingIds: Set<string>;
  commonStylePrompt: string;
  onSelectSheetInStudio: (sheet: SpriteSheetSpec) => void;
  onGenerateSingle: (sheet: SpriteSheetSpec) => void;
  onGenerateMany: (sheets: SpriteSheetSpec[]) => void;
  onUploadSingle: (sheet: SpriteSheetSpec, file: File) => void;
  onExportZipSelected: (sheetIds: string[]) => void;
}

type StatusFilter = 'all' | 'ready' | 'pending' | 'error';

export const BatchMatrixView: React.FC<BatchMatrixViewProps> = ({
  assetsById,
  errorsById,
  generatingIds,
  commonStylePrompt,
  onSelectSheetInStudio,
  onGenerateSingle,
  onGenerateMany,
  onUploadSingle,
  onExportZipSelected,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_SPRITE_SHEETS.filter((sheet) => {
      if (q) {
        const hit =
          sheet.filename.toLowerCase().includes(q) ||
          sheet.creatureNameTr.toLowerCase().includes(q) ||
          sheet.creatureId.toLowerCase().includes(q);
        if (!hit) return false;
      }
      const isReady = Boolean(assetsById[sheet.id]);
      const hasError = Boolean(errorsById[sheet.id]);
      if (statusFilter === 'ready' && !isReady) return false;
      if (statusFilter === 'pending' && (isReady || hasError)) return false;
      if (statusFilter === 'error' && !hasError) return false;
      return true;
    });
  }, [search, statusFilter, assetsById, errorsById]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllVisible = () => {
    const allSelected = filtered.length > 0 && filtered.every((s) => selectedIds.has(s.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        filtered.forEach((s) => next.delete(s.id));
      } else {
        filtered.forEach((s) => next.add(s.id));
      }
      return next;
    });
  };

  const selectedReadyCount = Array.from(selectedIds).filter((id) => Boolean(assetsById[id])).length;

  const handleCopyPrompt = async (sheet: SpriteSheetSpec) => {
    const full = composeFullPrompt(commonStylePrompt, sheet.sheetPrompt);
    await navigator.clipboard.writeText(full);
    setCopiedId(sheet.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Tüm Sprite Sayfaları ({ALL_SPRITE_SHEETS.length})</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Her dosya için birleşik Gemini promptunu kopyalayabilir, tekil/toplu üretim başlatabilir veya yerel PNG yükleyebilirsiniz.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={() => onGenerateMany(ALL_SPRITE_SHEETS.filter((s) => selectedIds.has(s.id)))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Seçilenleri Üret ({selectedIds.size})
          </button>

          <button
            type="button"
            disabled={selectedReadyCount === 0}
            onClick={() => onExportZipSelected(Array.from(selectedIds))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Seçilenleri ZIP İndir ({selectedReadyCount})
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
          {(
            [
              ['all', 'Tümü'],
              ['ready', 'Hazır'],
              ['pending', 'Bekliyor'],
              ['error', 'Hatalı'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === val
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="matrix-search" className="sr-only">
            Tabloda ara
          </label>
          <input
            id="matrix-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Dosya veya hayvan ara..."
            className="w-72 px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-3 w-10">
                  <input
                    type="checkbox"
                    aria-label="Görünür tüm satırları seç"
                    checked={filtered.length > 0 && filtered.every((s) => selectedIds.has(s.id))}
                    onChange={toggleAllVisible}
                    className="rounded border-slate-300 accent-emerald-700 cursor-pointer"
                  />
                </th>
                <th className="py-2.5 px-3">Dosya Adı</th>
                <th className="py-2.5 px-3">Hayvan</th>
                <th className="py-2.5 px-3">Animasyon</th>
                <th className="py-2.5 px-3 text-right">Boyut</th>
                <th className="py-2.5 px-3">Durum</th>
                <th className="py-2.5 px-3 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((sheet) => {
                const asset = assetsById[sheet.id];
                const isGenerating = generatingIds.has(sheet.id);
                const err = errorsById[sheet.id];

                return (
                  <tr key={sheet.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2 px-3">
                      <input
                        type="checkbox"
                        aria-label={`${sheet.filename} seç`}
                        checked={selectedIds.has(sheet.id)}
                        onChange={() => toggleSelect(sheet.id)}
                        className="rounded border-slate-300 accent-emerald-700 cursor-pointer"
                      />
                    </td>
                    <td className="py-2 px-3 font-mono text-xs font-medium text-slate-900">
                      {sheet.filename}
                    </td>
                    <td className="py-2 px-3 text-slate-700">
                      <span>{sheet.creatureNameTr}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="text-xs text-slate-500">{getCategoryLabelTr(sheet.category)}</span>
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-600">{sheet.animationLabelTr}</td>
                    <td className="py-2 px-3 text-right font-mono text-xs tabular-nums text-slate-600">
                      {sheet.width}×{sheet.height}
                    </td>
                    <td className="py-2 px-3 text-xs">
                      {isGenerating ? (
                        <span className="text-amber-700 font-medium">Üretiliyor...</span>
                      ) : asset ? (
                        <span className="text-emerald-700 font-medium">
                          Hazır ({asset.source === 'gemini' ? 'Gemini' : 'Yüklendi'})
                        </span>
                      ) : err ? (
                        <span className="text-red-600 font-medium" title={err}>
                          Hata
                        </span>
                      ) : (
                        <span className="text-slate-400">Bekliyor</span>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyPrompt(sheet)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded bg-white hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                        >
                          {copiedId === sheet.id ? (
                            <Check className="w-3 h-3 text-emerald-700" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedId === sheet.id ? 'Kopyalandı' : 'Prompt'}
                        </button>

                        <label className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded bg-white hover:bg-slate-50 whitespace-nowrap cursor-pointer">
                          <Upload className="w-3 h-3" />
                          Yükle
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) onUploadSingle(sheet, file);
                              e.target.value = '';
                            }}
                          />
                        </label>

                        <button
                          type="button"
                          disabled={isGenerating}
                          onClick={() => onGenerateSingle(sheet)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-800 border border-emerald-200 rounded bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          Üret
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectSheetInStudio(sheet)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 border border-slate-200 rounded bg-white hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                        >
                          <Play className="w-3 h-3" />
                          Aç
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    Filtreye uygun sprite sayfası bulunamadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
