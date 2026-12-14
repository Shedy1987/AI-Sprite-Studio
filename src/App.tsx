import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ALL_SPRITE_SHEETS,
  COMMON_STYLE_PROMPT,
  CREATURES,
  composeFullPrompt,
  getCategoryLabelTr,
  type CreatureCategory,
  type SpriteSheetSpec,
} from './utils/spriteCatalog';
import {
  buildSpritesZipBlob,
  deleteStoredSprite,
  fileToDataUrl,
  loadAllStoredSprites,
  processSpriteSheetImage,
  saveStoredSprite,
  type StoredSpriteAsset,
} from './utils/spriteProcessor';
import { SpriteAnimator } from './components/SpriteAnimator';
import { BatchMatrixView } from './components/BatchMatrixView';
import { CommonStyleView } from './components/CommonStyleView';
import { BulkZipPanel } from './components/BulkZipPanel';

type ActiveTab = 'studio' | 'matrix' | 'style' | 'bulk';
type ModelChoice = 'gemini-nano-banana-3' | 'gemini-3.1-flash-lite-image';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('studio');
  const [selectedCreatureId, setSelectedCreatureId] = useState<string>(CREATURES[0].id);
  const [selectedSheetId, setSelectedSheetId] = useState<string>(ALL_SPRITE_SHEETS[0].id);
  const [categoryFilter, setCategoryFilter] = useState<'all' | CreatureCategory>('all');
  const [creatureSearch, setCreatureSearch] = useState('');

  const [commonStylePrompt, setCommonStylePrompt] = useState(COMMON_STYLE_PROMPT);
  const [customSheetPrompts, setCustomSheetPrompts] = useState<Record<string, string>>({});
  const [selectedModel, setSelectedModel] = useState<ModelChoice>('gemini-nano-banana-3');
  const [removeBackground, setRemoveBackground] = useState(true);
  const [alignFrames256, setAlignFrames256] = useState(true);

  const [assetsById, setAssetsById] = useState<Record<string, StoredSpriteAsset>>({});
  const [errorsById, setErrorsById] = useState<Record<string, string>>({});
  const [generatingIds, setGeneratingIds] = useState<Set<string>>(new Set());
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);

  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    done: number;
    total: number;
    currentFilename?: string;
  } | null>(null);
  const batchStopRef = useRef(false);

  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isDraggingStrip, setIsDraggingStrip] = useState(false);

  useEffect(() => {
    void loadAllStoredSprites().then((loaded) => {
      setAssetsById(loaded);
    });

    void fetch('/api/health')
      .then((res) => res.json())
      .then((data: { hasApiKey?: boolean }) => {
        setHasApiKey(Boolean(data.hasApiKey));
      })
      .catch(() => {
        setHasApiKey(null);
      });
  }, []);

  const activeCreature = useMemo(
    () => CREATURES.find((c) => c.id === selectedCreatureId) ?? CREATURES[0],
    [selectedCreatureId]
  );

  const creatureSheets = useMemo(
    () => ALL_SPRITE_SHEETS.filter((s) => s.creatureId === activeCreature.id),
    [activeCreature.id]
  );

  const activeSheet = useMemo(
    () =>
      creatureSheets.find((s) => s.id === selectedSheetId) ??
      creatureSheets[0] ??
      ALL_SPRITE_SHEETS[0],
    [creatureSheets, selectedSheetId]
  );

  const filteredCreatures = useMemo(() => {
    const q = creatureSearch.trim().toLowerCase();
    return CREATURES.filter((c) => {
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      if (q) {
        return c.nameTr.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
      }
      return true;
    });
  }, [categoryFilter, creatureSearch]);

  const activeSheetPromptText = customSheetPrompts[activeSheet.id] ?? activeSheet.sheetPrompt;
  const fullCombinedPrompt = composeFullPrompt(commonStylePrompt, activeSheetPromptText);
  const activeAsset = assetsById[activeSheet.id];
  const activeError = errorsById[activeSheet.id];
  const readyCount = Object.keys(assetsById).length;

  const showToast = useCallback((msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  const selectCreature = (creatureId: string) => {
    setSelectedCreatureId(creatureId);
    const firstSheet = ALL_SPRITE_SHEETS.find((s) => s.creatureId === creatureId);
    if (firstSheet) setSelectedSheetId(firstSheet.id);
  };

  const processAndStoreAsset = useCallback(
    async (
      sheet: SpriteSheetSpec,
      rawImageDataUrl: string,
      source: 'gemini' | 'upload',
      modelUsed?: string
    ) => {
      const processed = await processSpriteSheetImage(rawImageDataUrl, sheet.frames, {
        removeBackground,
        alignFrames256,
      });

      const asset: StoredSpriteAsset = {
        sheetId: sheet.id,
        filename: sheet.filename,
        dataUrl: processed.dataUrl,
        rawImageDataUrl,
        width: processed.width,
        height: processed.height,
        frames: sheet.frames,
        source,
        modelUsed,
        updatedAt: Date.now(),
      };

      await saveStoredSprite(asset);
      setAssetsById((prev) => ({ ...prev, [sheet.id]: asset }));
      setErrorsById((prev) => {
        const next = { ...prev };
        delete next[sheet.id];
        return next;
      });
      return asset;
    },
    [removeBackground, alignFrames256]
  );

  const generateSingleSheet = useCallback(
    async (sheet: SpriteSheetSpec): Promise<boolean> => {
      const promptText = composeFullPrompt(
        commonStylePrompt,
        customSheetPrompts[sheet.id] ?? sheet.sheetPrompt
      );

      setGeneratingIds((prev) => new Set(prev).add(sheet.id));
      setErrorsById((prev) => {
        const next = { ...prev };
        delete next[sheet.id];
        return next;
      });

      try {
        const res = await fetch('/api/generate-sprite', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sheetId: sheet.id,
            prompt: promptText,
            model: selectedModel,
            frames: sheet.frames,
            transparent: removeBackground,
          }),
        });

        const payload = (await res.json()) as {
          imageDataUrl?: string;
          modelUsed?: string;
          error?: string;
        };

        if (!res.ok || !payload.imageDataUrl) {
          const message = payload.error || `Sunucu hatasÄ± (${res.status})`;
          setErrorsById((prev) => ({ ...prev, [sheet.id]: message }));
          return false;
        }

        await processAndStoreAsset(sheet, payload.imageDataUrl, 'gemini', payload.modelUsed);
        showToast(`${sheet.filename} Ã¼retildi ve 256Ã—256 ÅŸeffaf PNG olarak iÅŸlendi.`);
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'AÄŸ hatasÄ± oluÅŸtu.';
        setErrorsById((prev) => ({ ...prev, [sheet.id]: message }));
        return false;
      } finally {
        setGeneratingIds((prev) => {
          const next = new Set(prev);
          next.delete(sheet.id);
          return next;
        });
      }
    },
    [commonStylePrompt, customSheetPrompts, selectedModel, removeBackground, processAndStoreAsset, showToast]
  );

  const startBatchGeneration = useCallback(
    async (sheets: SpriteSheetSpec[]) => {
      if (sheets.length === 0 || isBatchRunning) return;
      batchStopRef.current = false;
      setIsBatchRunning(true);
      setBatchProgress({ done: 0, total: sheets.length, currentFilename: sheets[0].filename });

      let successCount = 0;
      for (let i = 0; i < sheets.length; i++) {
        if (batchStopRef.current) break;
        const sheet = sheets[i];
        setBatchProgress({ done: i, total: sheets.length, currentFilename: sheet.filename });
        const ok = await generateSingleSheet(sheet);
        if (ok) successCount++;
        setBatchProgress({ done: i + 1, total: sheets.length, currentFilename: sheet.filename });
      }

      setIsBatchRunning(false);
      showToast(
        batchStopRef.current
          ? `Toplu Ã¼retim durduruldu (${successCount} sayfa tamamlandÄ±).`
          : `Toplu iÅŸlem tamamlandÄ±: ${successCount}/${sheets.length} sayfa Ã¼retildi.`
      );
    },
    [generateSingleSheet, isBatchRunning, showToast]
  );

  const handleUploadSingle = async (sheet: SpriteSheetSpec, file: File) => {
    try {
      const rawUrl = await fileToDataUrl(file);
      await processAndStoreAsset(sheet, rawUrl, 'upload');
      showToast(`${sheet.filename} yÃ¼klendi ve ${sheet.width}Ã—${sheet.height} PNG olarak hizalandÄ±.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Dosya iÅŸlenemedi.';
      setErrorsById((prev) => ({ ...prev, [sheet.id]: message }));
    }
  };

  const handleReprocessActive = async () => {
    if (!activeAsset) return;
    const sourceUrl = activeAsset.rawImageDataUrl || activeAsset.dataUrl;
    await processAndStoreAsset(activeSheet, sourceUrl, activeAsset.source, activeAsset.modelUsed);
    showToast(`${activeSheet.filename} gÃ¼ncel ayarlarla yeniden iÅŸlendi.`);
  };

  const handleDeleteAsset = async (sheet: SpriteSheetSpec) => {
    await deleteStoredSprite(sheet.id);
    setAssetsById((prev) => {
      const next = { ...prev };
      delete next[sheet.id];
      return next;
    });
    showToast(`${sheet.filename} temizlendi.`);
  };

  const handleBulkFileImport = async (files: FileList) => {
    let matched = 0;
    const unmatched: string[] = [];

    for (const file of Array.from(files)) {
      const normalizedName = file.name.toLowerCase().replace(/\s+/g, '_');
      const baseName = normalizedName.replace(/\.[^.]+$/, '');
      const found = ALL_SPRITE_SHEETS.find(
        (s) => s.filename.toLowerCase() === normalizedName || s.id.toLowerCase() === baseName
      );

      if (!found) {
        unmatched.push(file.name);
        continue;
      }

      const rawUrl = await fileToDataUrl(file);
      await processAndStoreAsset(found, rawUrl, 'upload');
      matched++;
    }

    return { matched, unmatched };
  };

  const triggerZipDownload = async (options: {
    groupByCreatureFolder: boolean;
    includePromptsManifest: boolean;
    onlySheetIds?: string[];
  }) => {
    const { blob, fileCount } = await buildSpritesZipBlob(ALL_SPRITE_SHEETS, assetsById, {
      ...options,
      commonStylePrompt,
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ai-sprite-studio-sprites.zip';
    link.click();
    URL.revokeObjectURL(url);
    showToast(`ai-sprite-studio-sprites.zip indirildi (${fileCount} PNG + manifest).`);
  };

  const handleCopyActivePrompt = async () => {
    await navigator.clipboard.writeText(fullCombinedPrompt);
    setCopiedPrompt(true);
    window.setTimeout(() => setCopiedPrompt(false), 1500);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 md:px-6 h-14 flex items-center justify-between gap-4 md:gap-8">
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('studio');
          }}
          className="text-sm md:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap min-w-0 md:shrink-0 font-display truncate"
        >
          AI Sprite Studio
        </a>

        <nav aria-label="Ana gezinme" className="hidden md:flex items-center gap-6 h-full">
          {(
            [
              ['studio', 'StÃ¼dyo'],
              ['matrix', `TÃ¼m Sayfalar (${ALL_SPRITE_SHEETS.length})`],
              ['style', 'Ortak Stil'],
              ['bulk', 'Toplu Ä°ÅŸlemler'],
            ] as const
          ).map(([tabId, label]) => (
            <button
              key={tabId}
              type="button"
              onClick={() => setActiveTab(tabId)}
              className={`h-full px-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tabId
                  ? 'border-emerald-700 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() =>
              void triggerZipDownload({
                groupByCreatureFolder: false,
                includePromptsManifest: true,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 md:px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            ZIP Ä°ndir ({readyCount}/{ALL_SPRITE_SHEETS.length})
          </button>
        </div>
      </header>

      {/* Mobile navigation strip (non-sticky to stay within 15% mobile sticky cap) */}
      <nav
        aria-label="Mobil gezinme"
        className="flex md:hidden items-center gap-4 px-4 bg-white border-b border-slate-200 overflow-x-auto"
      >
        {(
          [
            ['studio', 'StÃ¼dyo'],
            ['matrix', `TÃ¼m Sayfalar (${ALL_SPRITE_SHEETS.length})`],
            ['style', 'Ortak Stil'],
            ['bulk', 'Toplu Ä°ÅŸlemler'],
          ] as const
        ).map(([tabId, label]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => setActiveTab(tabId)}
            className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tabId
                ? 'border-emerald-700 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {statusMessage && (
        <div
          role="status"
          className="bg-slate-900 text-white text-xs px-6 py-2 flex items-center justify-between"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-300 hover:text-white underline cursor-pointer"
          >
            Kapat
          </button>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'studio' && (
          <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row min-h-[calc(100vh-3.5rem)]">
            {/* Left Sidebar: Creature Picker */}
            <aside className="w-full lg:w-[272px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
              <div className="p-4 border-b border-slate-200 flex flex-col gap-3">
                <div>
                  <label htmlFor="creature-search-input" className="sr-only">
                    Hayvan ara
                  </label>
                  <input
                    id="creature-search-input"
                    type="search"
                    value={creatureSearch}
                    onChange={(e) => setCreatureSearch(e.target.value)}
                    placeholder="Hayvan ara (Ã¶r. fox, cow)..."
                    className="w-full px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      ['all', 'TÃ¼mÃ¼'],
                      ['farm_wild', 'Ã‡iftlik & VahÅŸi'],
                      ['pet_variant', 'Evcil Varyant'],
                      ['ambient', 'KÃ¼Ã§Ã¼k CanlÄ±lar'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setCategoryFilter(val)}
                      className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                        categoryFilter === val
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[320px] lg:max-h-[calc(100vh-11rem)]">
                {filteredCreatures.map((creature) => {
                  const sheets = ALL_SPRITE_SHEETS.filter((s) => s.creatureId === creature.id);
                  const doneCount = sheets.filter((s) => Boolean(assetsById[s.id])).length;
                  const isActive = creature.id === activeCreature.id;

                  return (
                    <button
                      key={creature.id}
                      type="button"
                      onClick={() => selectCreature(creature.id)}
                      className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isActive ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {creature.nameTr}
                        </div>
                        <div className="text-xs text-slate-500 font-mono truncate">
                          {creature.id} Â· {getCategoryLabelTr(creature.category)}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          doneCount === sheets.length ? 'text-emerald-700 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {doneCount}/{sheets.length}
                      </span>
                    </button>
                  );
                })}
                {filteredCreatures.length === 0 && (
                  <p className="p-6 text-center text-xs text-slate-500">
                    Aramayla eÅŸleÅŸen hayvan bulunamadÄ±.
                  </p>
                )}
              </div>
            </aside>

            {/* Center Viewport: Live Animator & Horizontal Sheet Strip */}
            <section className="flex-1 p-6 flex flex-col gap-6 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    {activeCreature.nameTr}
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono">
                    {activeSheet.filename} Â· {activeSheet.width}Ã—{activeSheet.height} px Â·{' '}
                    {activeSheet.frames} kare (256Ã—256)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                  {creatureSheets.map((sheet) => {
                    const hasAsset = Boolean(assetsById[sheet.id]);
                    const isSelected = sheet.id === activeSheet.id;
                    return (
                      <button
                        key={sheet.id}
                        type="button"
                        onClick={() => setSelectedSheetId(sheet.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {sheet.animationLabelTr}
                        {hasAsset ? ' âœ“' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <SpriteAnimator sheet={activeSheet} asset={activeAsset} />
              </div>

              {/* Full Horizontal Strip Preview & Direct Drop Zone */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Sprite SayfasÄ± Åeridi ({activeSheet.width}Ã—{activeSheet.height})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Buraya doÄŸrudan PNG/JPG sÃ¼rÃ¼kleyip bÄ±rakabilir veya kare hizalamasÄ±nÄ± kontrol edebilirsiniz.
                    </p>
                  </div>

                  {activeAsset && (
                    <div className="flex items-center gap-2">
                      <a
                        href={activeAsset.dataUrl}
                        download={activeSheet.filename}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        PNG Ä°ndir
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAsset(activeSheet)}
                        aria-label={`${activeSheet.filename} gÃ¶rselini sil`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-red-200 bg-white text-red-700 hover:bg-red-50 whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Temizle
                      </button>
                    </div>
                  )}
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingStrip(true);
                  }}
                  onDragLeave={() => setIsDraggingStrip(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingStrip(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleUploadSingle(activeSheet, file);
                  }}
                  className={`relative rounded-lg border overflow-x-auto checkerboard-bg p-3 transition-colors ${
                    isDraggingStrip ? 'border-emerald-700 ring-2 ring-emerald-700/20' : 'border-slate-200'
                  }`}
                >
                  {activeAsset ? (
                    <div className="w-full">
                      <img
                        src={activeAsset.dataUrl}
                        alt={`${activeSheet.filename} sprite sheet`}
                        referrerPolicy="no-referrer"
                        className="w-full max-w-[768px] h-auto pixelated-canvas mx-auto block"
                      />
                    </div>
                  ) : (
                    <div
                      className="grid gap-2 py-2"
                      style={{
                        gridTemplateColumns: `repeat(${activeSheet.frames}, minmax(64px, 1fr))`,
                      }}
                    >
                      {Array.from({ length: activeSheet.frames }).map((_, idx) => (
                        <div
                          key={idx}
                          className="aspect-square rounded border border-dashed border-slate-300 bg-white/70 flex flex-col items-center justify-center text-xs font-mono text-slate-400"
                        >
                          <span>Kare {idx + 1}</span>
                          <span className="text-[11px]">256Ã—256</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Right Inspector: Generation, Prompt & Pixel Processing */}
            <aside className="w-full lg:w-[348px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 p-5 flex flex-col gap-5">
              <div className="flex flex-col gap-3">
                <h2 className="text-sm font-semibold text-slate-900">Ãœretim ve Ä°ÅŸleme</h2>

                <div>
                  <label htmlFor="model-select" className="block text-xs font-medium text-slate-600 mb-1">
                    Gemini GÃ¶rsel Modeli
                  </label>
                  <select
                    id="model-select"
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value as ModelChoice)}
                    className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                  >
                    <option value="gemini-nano-banana-3">gemini-nano-banana-3 (Åeffaf PNG + YÃ¼ksek Detay)</option>
                    <option value="gemini-3.1-flash-lite-image">gemini-3.1-flash-lite-image (HÄ±zlÄ±)</option>
                  </select>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={generatingIds.has(activeSheet.id) || isBatchRunning}
                    onClick={() => void generateSingleSheet(activeSheet)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    {generatingIds.has(activeSheet.id)
                      ? 'Gemini ile Ãœretiliyor...'
                      : `${activeSheet.filename} Ãœret (Gemini)`}
                  </button>

                  <button
                    type="button"
                    disabled={isBatchRunning}
                    onClick={() => void startBatchGeneration(creatureSheets)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    {activeCreature.nameTr} iÃ§in {creatureSheets.length} SayfayÄ± SÄ±rayla Ãœret
                  </button>
                </div>

                {activeError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <div>
                      <p className="font-semibold">Gemini Ãœretim HatasÄ±</p>
                      <p className="mt-0.5 leading-relaxed">{activeError}</p>
                    </div>
                  </div>
                )}

                {hasApiKey === false && !activeError && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <p className="font-semibold">Ãœcretli Gemini API AnahtarÄ± Gerekli</p>
                    <p className="mt-0.5 leading-relaxed">
                      DoÄŸrudan API Ã¼retimi iÃ§in Settings &gt; Secrets panelinden faturalandÄ±rmalÄ± bir anahtar ekleyin. Dilerseniz aÅŸaÄŸÄ±daki promptu kopyalayÄ±p Ã¼rettiÄŸiniz gÃ¶rseli buraya yÃ¼kleyebilirsiniz.
                    </p>
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 pt-4 flex flex-col gap-3">
                <h3 className="text-xs font-semibold text-slate-900">Piksel Normalizasyon AyarlarÄ±</h3>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={removeBackground}
                    onChange={(e) => setRemoveBackground(e.target.checked)}
                    className="rounded border-slate-300 accent-emerald-700"
                  />
                  <span>Arka planÄ± otomatik ÅŸeffaf yap (Alpha PNG)</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alignFrames256}
                    onChange={(e) => setAlignFrames256(e.target.checked)}
                    className="rounded border-slate-300 accent-emerald-700"
                  />
                  <span>Her kareyi 256Ã—256 ortala ve ayaklarÄ± hizala</span>
                </label>

                <div className="flex items-center gap-2">
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    GÃ¶rsel YÃ¼kle
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadSingle(activeSheet, file);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    disabled={!activeAsset}
                    onClick={() => void handleReprocessActive()}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Yeniden Ä°ÅŸle
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 flex flex-col gap-2.5 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="sheet-prompt-editor" className="text-xs font-semibold text-slate-900">
                    Sayfa Promptu
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleCopyActivePrompt()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedPrompt ? (
                      <Check className="w-3 h-3 text-emerald-700" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedPrompt ? 'KopyalandÄ±' : 'BirleÅŸik Promptu Kopyala'}
                  </button>
                </div>

                <textarea
                  id="sheet-prompt-editor"
                  rows={5}
                  value={activeSheetPromptText}
                  onChange={(e) =>
                    setCustomSheetPrompts((prev) => ({
                      ...prev,
                      [activeSheet.id]: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-800 leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
                />

                <details className="text-xs text-slate-500">
                  <summary className="cursor-pointer font-medium text-slate-700 hover:text-slate-900">
                    Tam birleÅŸik prompt Ã¶nizlemesi (Ortak Stil + Sayfa)
                  </summary>
                  <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-700 max-h-44 overflow-y-auto">
                    {fullCombinedPrompt}
                  </pre>
                </details>
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'matrix' && (
          <BatchMatrixView
            assetsById={assetsById}
            errorsById={errorsById}
            generatingIds={generatingIds}
            commonStylePrompt={commonStylePrompt}
            onSelectSheetInStudio={(sheet) => {
              setSelectedCreatureId(sheet.creatureId);
              setSelectedSheetId(sheet.id);
              setActiveTab('studio');
            }}
            onGenerateSingle={(sheet) => void generateSingleSheet(sheet)}
            onGenerateMany={(sheets) => void startBatchGeneration(sheets)}
            onUploadSingle={(sheet, file) => void handleUploadSingle(sheet, file)}
            onExportZipSelected={(sheetIds) =>
              void triggerZipDownload({
                groupByCreatureFolder: false,
                includePromptsManifest: true,
                onlySheetIds: sheetIds,
              })
            }
          />
        )}

        {activeTab === 'style' && (
          <CommonStyleView
            commonStylePrompt={commonStylePrompt}
            onChangeCommonStylePrompt={setCommonStylePrompt}
          />
        )}

        {activeTab === 'bulk' && (
          <BulkZipPanel
            assetsById={assetsById}
            errorsById={errorsById}
            hasApiKey={hasApiKey}
            isBatchRunning={isBatchRunning}
            batchProgress={batchProgress}
            onStartBatch={(sheets) => void startBatchGeneration(sheets)}
            onStopBatch={() => {
              batchStopRef.current = true;
            }}
            onBulkFileImport={handleBulkFileImport}
            onDownloadZip={(opts) => void triggerZipDownload(opts)}
          />
        )}
      </main>
    </div>
  );
}

