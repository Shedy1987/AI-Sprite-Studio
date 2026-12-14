import React, { useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import {
  ALL_SPRITE_SHEETS,
  COMMON_STYLE_PROMPT,
  CREATURES,
  composeFullPrompt,
  getCategoryLabelTr,
} from '../utils/spriteCatalog';

interface CommonStyleViewProps {
  commonStylePrompt: string;
  onChangeCommonStylePrompt: (value: string) => void;
}

export const CommonStyleView: React.FC<CommonStyleViewProps> = ({
  commonStylePrompt,
  onChangeCommonStylePrompt,
}) => {
  const [copiedCommon, setCopiedCommon] = useState(false);

  const handleCopyCommon = async () => {
    await navigator.clipboard.writeText(commonStylePrompt);
    setCopiedCommon(true);
    window.setTimeout(() => setCopiedCommon(false), 1500);
  };

  const handleDownloadAllPromptsTxt = () => {
    const blocks: string[] = [
      '====================================================================',
      'WHISPERING VALLEY: ORTAK STIL PROMPTU',
      '====================================================================',
      commonStylePrompt,
      '',
    ];

    for (const sheet of ALL_SPRITE_SHEETS) {
      blocks.push('--------------------------------------------------------------------');
      blocks.push(`DOSYA: ${sheet.filename} (${sheet.width}x${sheet.height}, ${sheet.frames} kare)`);
      blocks.push('--------------------------------------------------------------------');
      blocks.push(composeFullPrompt(commonStylePrompt, sheet.sheetPrompt));
      blocks.push('');
    }

    const blob = new Blob([blocks.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ai-sprite-studio-prompts.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Ortak Stil KuralÄ± & Prompt Paketi</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            TÃ¼m 58 sprite sayfasÄ±nÄ±n baÅŸÄ±na otomatik eklenen stil tanÄ±mÄ±. DÃ¼zenlemeler tÃ¼m promptlara anÄ±nda yansÄ±r.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadAllPromptsTxt}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            58 BirleÅŸik Promptu Ä°ndir (.txt)
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="common-style-textarea" className="text-sm font-semibold text-slate-900">
            Ortak Stil Promptu
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeCommonStylePrompt(COMMON_STYLE_PROMPT)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              VarsayÄ±lana DÃ¶n
            </button>
            <button
              type="button"
              onClick={handleCopyCommon}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {copiedCommon ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCommon ? 'KopyalandÄ±' : 'Kopyala'}
            </button>
          </div>
        </div>
        <textarea
          id="common-style-textarea"
          rows={9}
          value={commonStylePrompt}
          onChange={(e) => onChangeCommonStylePrompt(e.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Hayvan & CanlÄ± Tarifleri ({CREATURES.length} tÃ¼r Â· {ALL_SPRITE_SHEETS.length} sayfa)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 px-4">Kod</th>
                <th className="py-2.5 px-4">TÃ¼r</th>
                <th className="py-2.5 px-4">Kategori</th>
                <th className="py-2.5 px-4">Ä°ngilizce Prompt Tarifi</th>
                <th className="py-2.5 px-4 text-right">Sayfa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {CREATURES.map((creature) => (
                <tr key={creature.id} className="hover:bg-slate-50/70">
                  <td className="py-2 px-4 font-mono text-xs font-medium text-slate-900">
                    {creature.id}
                  </td>
                  <td className="py-2 px-4 text-slate-800">{creature.nameTr}</td>
                  <td className="py-2 px-4 text-xs text-slate-500">
                    {getCategoryLabelTr(creature.category)}
                  </td>
                  <td className="py-2 px-4 text-xs text-slate-600">
                    {creature.description}
                    {creature.extraPromptRule ? ` (+ ${creature.extraPromptRule})` : ''}
                  </td>
                  <td className="py-2 px-4 text-right font-mono text-xs tabular-nums text-slate-600">
                    {creature.animations.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

