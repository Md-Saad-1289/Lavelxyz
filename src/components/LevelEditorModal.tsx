import React, { useMemo, useState } from 'react';
import { Code2, FolderOpen, Play, RotateCcw, Save, Trash2, X } from 'lucide-react';
import { LevelRepository, buildLevelFromGrid } from '../game/LevelData.js';
import { WORLD_ENVIRONMENTS } from '../game/WorldEnvironments.js';

interface LevelEditorModalProps {
  onClose: () => void;
  onPlayLevel: (levelJson: Record<string, unknown>) => void;
  onSavedLevelsChanged: () => void;
}

const GRID_ROWS = 14;
const DEFAULT_COLS = 44;

const BRUSHES = [
  { char: '#', label: 'Ground', color: 'bg-emerald-500 text-white' },
  { char: 'I', label: 'Ice', color: 'bg-sky-300 text-slate-950' },
  { char: 'H', label: 'Ghost', color: 'bg-purple-500 text-white' },
  { char: 'F', label: 'Cloud', color: 'bg-amber-200 text-slate-950' },
  { char: 'B', label: 'Bounce', color: 'bg-rose-500 text-white' },
  { char: '^', label: 'Spike', color: 'bg-red-600 text-white' },
  { char: 'L', label: 'Lava', color: 'bg-orange-500 text-white' },
  { char: 'S', label: 'Steam', color: 'bg-amber-500 text-slate-950' },
  { char: 'W', label: 'Wind Up', color: 'bg-cyan-400 text-slate-950' },
  { char: 'E', label: 'Slime', color: 'bg-green-500 text-white' },
  { char: 'M', label: 'Bat', color: 'bg-purple-700 text-white' },
  { char: 'K', label: 'Knight', color: 'bg-slate-600 text-white' },
  { char: 'O', label: 'Boom Bot', color: 'bg-rose-700 text-white' },
  { char: 'C', label: 'Check', color: 'bg-teal-500 text-white' },
  { char: 'P', label: 'Spawn', color: 'bg-sky-600 text-white' },
  { char: 'G', label: 'Goal', color: 'bg-yellow-400 text-slate-950' },
  { char: '.', label: 'Erase', color: 'bg-slate-200 text-slate-900' },
] as const;

const CELL_STYLES: Record<string, string> = {
  '#': 'bg-emerald-600 border-emerald-800',
  I: 'bg-sky-300 border-sky-500',
  H: 'bg-purple-500/75 border-purple-300',
  F: 'bg-amber-200 border-amber-500',
  B: 'bg-rose-500 border-rose-800',
  '^': 'bg-red-600 border-red-900',
  L: 'bg-orange-500 border-orange-700',
  S: 'bg-amber-500 border-amber-700',
  W: 'bg-cyan-300 border-cyan-600',
  E: 'bg-green-500 border-green-800 text-white',
  M: 'bg-purple-700 border-purple-950 text-white',
  K: 'bg-slate-600 border-slate-900 text-white',
  O: 'bg-rose-700 border-rose-950 text-white',
  C: 'bg-teal-500 border-teal-800',
  P: 'bg-sky-600 border-sky-900',
  G: 'bg-yellow-400 border-yellow-600',
  '.': 'bg-slate-900/5 border-slate-200/70',
};

function createStarterRows(worldId: string, cols = DEFAULT_COLS): string[] {
  const rows = Array.from({ length: GRID_ROWS }, () => '.'.repeat(cols));
  const setTile = (r: number, c: number, ch: string) => {
    if (r < 0 || r >= GRID_ROWS || c < 0 || c >= cols) return;
    rows[r] = rows[r].slice(0, c) + ch + rows[r].slice(c + 1);
  };
  const fillRange = (r: number, startC: number, endC: number, ch: string) => {
    for (let c = startC; c <= endC; c++) setTile(r, c, ch);
  };

  // Start & finish pads
  fillRange(10, 0, 7, '#');
  fillRange(11, 0, 7, '#');
  setTile(9, 1, 'P');

  if (worldId === 'frozen_world') {
    fillRange(10, 4, 7, 'I');
    fillRange(9, 10, 15, 'I');
    fillRange(8, 18, 23, 'I');
    fillRange(9, 26, 33, 'I');
  } else if (worldId === 'lava_world') {
    fillRange(12, 8, 28, 'L');
    fillRange(13, 8, 28, 'L');
    fillRange(9, 10, 13, '#');
    setTile(9, 16, 'B');
    fillRange(7, 19, 24, '#');
    fillRange(9, 27, 33, '#');
  } else if (worldId === 'haunted_forest') {
    fillRange(9, 10, 12, 'H');
    fillRange(8, 15, 17, 'H');
    fillRange(9, 20, 26, '#');
    fillRange(8, 29, 31, 'H');
  } else if (worldId === 'mechanical_factory') {
    setTile(9, 5, 'S');
    fillRange(9, 10, 16, '#');
    setTile(8, 13, 'S');
    fillRange(8, 19, 25, '#');
    fillRange(9, 28, 33, '#');
  } else if (worldId === 'sky_world') {
    setTile(10, 9, 'W');
    fillRange(8, 12, 14, 'F');
    fillRange(7, 17, 19, 'F');
    fillRange(8, 22, 25, 'F');
    fillRange(9, 28, 33, 'F');
  } else {
    fillRange(9, 10, 15, '#');
    setTile(8, 13, '^');
    fillRange(8, 18, 23, '#');
    setTile(9, 26, 'B');
    fillRange(8, 29, 34, '#');
  }

  setTile(8, 21, 'C');
  fillRange(9, 35, cols - 1, '#');
  fillRange(10, 35, cols - 1, '#');
  setTile(8, cols - 4, 'G');
  return rows;
}

export const LevelEditorModal: React.FC<LevelEditorModalProps> = ({
  onClose,
  onPlayLevel,
  onSavedLevelsChanged,
}) => {
  const [worldId, setWorldId] = useState<string>('green_valley');
  const [levelId, setLevelId] = useState<string>(() => `custom_${Date.now()}`);
  const [levelName, setLevelName] = useState<string>('My Custom Stage');
  const [tileRows, setTileRows] = useState<string[]>(() => createStarterRows('green_valley'));
  const [brush, setBrush] = useState<string>('#');
  const [isPainting, setIsPainting] = useState<boolean>(false);
  const [showJsonPanel, setShowJsonPanel] = useState<boolean>(false);
  const [jsonText, setJsonText] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [savedLevels, setSavedLevels] = useState<any[]>(() => LevelRepository.loadSavedLevels());

  const worldList = useMemo(() => Object.values(WORLD_ENVIRONMENTS), []);

  const buildCurrentJson = () =>
    buildLevelFromGrid({
      id: levelId,
      name: levelName.trim() || 'Custom Stage',
      subtitle: `Custom ${WORLD_ENVIRONMENTS[worldId as keyof typeof WORLD_ENVIRONMENTS]?.name || 'World'} stage`,
      world: worldId,
      width: (tileRows[0]?.length || DEFAULT_COLS) * 40,
      height: GRID_ROWS * 40,
      tileRows,
    });

  const paintCell = (r: number, c: number, activeBrush = brush) => {
    setTileRows((prev) => {
      const next = [...prev];
      if (activeBrush === 'P' || activeBrush === 'G') {
        for (let rowIdx = 0; rowIdx < next.length; rowIdx++) {
          if (next[rowIdx].includes(activeBrush)) {
            next[rowIdx] = next[rowIdx].replaceAll(activeBrush, '.');
          }
        }
      }
      const line = next[r];
      next[r] = line.slice(0, c) + activeBrush + line.slice(c + 1);
      return next;
    });
  };

  const handleWorldSwitch = (nextWorld: string) => {
    setWorldId(nextWorld);
  };

  const handleLoadWorldStarter = () => {
    setTileRows(createStarterRows(worldId));
    setStatusMessage('Loaded starter layout for this world.');
  };

  const handleSave = () => {
    try {
      const built = buildCurrentJson();
      LevelRepository.saveCustomLevel(built);
      setSavedLevels(LevelRepository.loadSavedLevels());
      onSavedLevelsChanged();
      setStatusMessage('Saved stage to browser storage.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to save stage.');
    }
  };

  const handleOpenJson = () => {
    if (!showJsonPanel) {
      setJsonText(LevelRepository.exportLevelJson(buildCurrentJson()));
      setShowJsonPanel(true);
    } else {
      setShowJsonPanel(false);
    }
  };

  const handleImportJson = () => {
    try {
      const imported = LevelRepository.importLevelJson(jsonText);
      setLevelId(String(imported.id || `custom_${Date.now()}`));
      setLevelName(imported.name || 'Imported Stage');
      setWorldId(imported.world || 'green_valley');
      if (Array.isArray(imported.tileRows) && imported.tileRows.length === GRID_ROWS) {
        setTileRows(imported.tileRows);
      }
      LevelRepository.saveCustomLevel(imported);
      setSavedLevels(LevelRepository.loadSavedLevels());
      onSavedLevelsChanged();
      setShowJsonPanel(false);
      setStatusMessage('Imported & saved JSON stage.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Invalid JSON format.');
    }
  };

  const handleLoadSaved = (lvl: any) => {
    setLevelId(String(lvl.id));
    setLevelName(lvl.name || 'Custom Stage');
    setWorldId(lvl.world || 'green_valley');
    if (Array.isArray(lvl.tileRows) && lvl.tileRows.length === GRID_ROWS) {
      setTileRows(lvl.tileRows);
      setStatusMessage(`Loaded "${lvl.name}" into editor.`);
    } else {
      setShowJsonPanel(true);
      setJsonText(LevelRepository.exportLevelJson(lvl));
      setStatusMessage(`Loaded "${lvl.name}" JSON.`);
    }
  };

  const handleDeleteSaved = (id: string) => {
    const next = LevelRepository.deleteCustomLevel(id);
    setSavedLevels(next);
    onSavedLevelsChanged();
    setStatusMessage('Deleted saved custom stage.');
  };

  const handlePlay = () => {
    const built = buildCurrentJson();
    onPlayLevel(built);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5 backdrop-blur-xs"
      onPointerUp={() => setIsPainting(false)}
    >
      <div className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl border-[3px] border-slate-900 bg-white shadow-[0_8px_0_#0f172a]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-950">Level Builder</h2>
            <p className="text-xs text-slate-500">
              Paint tiles on the grid, pick any world theme, save, or import/export JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Level Builder"
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-slate-900 bg-slate-100 text-slate-900 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Metadata Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Stage Name</label>
              <input
                type="text"
                value={levelName}
                onChange={(e) => setLevelName(e.target.value)}
                maxLength={32}
                className="w-full rounded-xl border-2 border-slate-300 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">World Environment</label>
              <select
                value={worldId}
                onChange={(e) => handleWorldSwitch(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                {worldList.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={handleLoadWorldStarter}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-900 hover:bg-slate-200 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Starter Grid
              </button>
              <button
                type="button"
                onClick={handleOpenJson}
                className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-900 bg-amber-200 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 whitespace-nowrap"
              >
                <Code2 className="h-3.5 w-3.5" />
                {showJsonPanel ? 'Grid View' : 'JSON'}
              </button>
            </div>
          </div>

          {/* Brush Palette or JSON Panel */}
          {!showJsonPanel ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {BRUSHES.map((item) => (
                  <button
                    key={item.char}
                    type="button"
                    onClick={() => setBrush(item.char)}
                    className={`rounded-lg border-2 px-2.5 py-1 text-xs font-bold transition-transform whitespace-nowrap ${
                      brush === item.char
                        ? `${item.color} border-slate-950 scale-105 shadow-[0_2px_0_#0f172a]`
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Scrollable Grid Canvas */}
              <div className="overflow-x-auto rounded-xl border-2 border-slate-900 bg-slate-50 p-2 select-none">
                <div
                  className="inline-grid gap-[2px]"
                  style={{ gridTemplateColumns: `repeat(${tileRows[0]?.length || DEFAULT_COLS}, 22px)` }}
                >
                  {tileRows.map((row, rIdx) =>
                    row.split('').map((ch, cIdx) => (
                      <button
                        key={`${rIdx}-${cIdx}`}
                        type="button"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          setIsPainting(true);
                          paintCell(rIdx, cIdx);
                        }}
                        onPointerEnter={() => {
                          if (isPainting) paintCell(rIdx, cIdx);
                        }}
                        aria-label={`Row ${rIdx + 1} Column ${cIdx + 1}`}
                        className={`h-[22px] w-[22px] rounded-[3px] border text-[10px] font-bold leading-none flex items-center justify-center ${
                          CELL_STYLES[ch] || CELL_STYLES['.']
                        }`}
                      >
                        {ch !== '.' && ch !== '#' && ch !== 'I' ? ch : ''}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <textarea
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                rows={12}
                className="w-full rounded-xl border-2 border-slate-900 bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:outline-none"
                spellCheck={false}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleImportJson}
                  className="rounded-xl border-2 border-slate-900 bg-sky-300 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-200 shadow-[0_3px_0_#0f172a]"
                >
                  Import & Save JSON
                </button>
              </div>
            </div>
          )}

          {/* Saved Custom Stages */}
          {savedLevels.length > 0 && (
            <div className="rounded-xl border-2 border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                <FolderOpen className="h-3.5 w-3.5" />
                Saved Custom Stages
              </div>
              <div className="flex flex-wrap gap-2">
                {savedLevels.map((lvl) => (
                  <div
                    key={lvl.id}
                    className="flex items-center gap-1 rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadSaved(lvl)}
                      className="hover:text-sky-700"
                    >
                      {lvl.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(lvl.id)}
                      aria-label={`Delete ${lvl.name}`}
                      className="ml-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {statusMessage && (
            <p className="text-xs font-semibold text-emerald-700">{statusMessage}</p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-slate-200 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-white px-4 py-2 font-display text-sm font-bold text-slate-900 hover:bg-slate-100 shadow-[0_3px_0_#0f172a]"
          >
            <Save className="h-4 w-4" />
            Save Stage
          </button>

          <button
            type="button"
            onClick={handlePlay}
            className="flex items-center gap-2 rounded-xl border-2 border-slate-900 bg-emerald-400 px-5 py-2 font-display text-sm font-bold text-slate-950 hover:bg-emerald-300 shadow-[0_3px_0_#0f172a]"
          >
            <Play className="h-4 w-4" />
            Play Test
          </button>
        </div>
      </div>
    </div>
  );
};
