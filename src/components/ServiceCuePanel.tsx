import { useState } from 'react';
import { ArrowDown, ArrowUp, Play, Plus, Trash2 } from 'lucide-react';
import { CueItem, OverlayMode } from '../types/studio';

interface ServiceCuePanelProps {
  cues: CueItem[];
  activeCueId: string | null;
  onCuePreview: (item: CueItem) => void;
  onPushLiveCue: (item: CueItem) => void;
  onAddSermonCue: (title: string, subtitle: string, mode: OverlayMode) => void;
  onMoveCue: (index: number, direction: -1 | 1) => void;
  onRemoveCue: (id: string) => void;
}

export function ServiceCuePanel({
  cues,
  activeCueId,
  onCuePreview,
  onPushLiveCue,
  onAddSermonCue,
  onMoveCue,
  onRemoveCue,
}: ServiceCuePanelProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('Sermon Point');

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    onAddSermonCue(title.trim(), subtitle.trim() || 'Sermon Point', 'sermon-point');
    setTitle('');
  }

  return (
    <section className="bg-[#121721] border border-slate-800/90 rounded-xl overflow-hidden flex flex-col">
      <div className="px-5 py-4 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold text-base text-slate-100">
            Service Cue & Run of Show
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Queue scriptures and sermon callout cards ahead of time, then step through live during broadcast.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-400 tabular-nums">
          {cues.length} {cues.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {/* Add Custom Sermon Callout Card */}
      <form
        onSubmit={handleCreate}
        className="px-5 py-3 border-b border-slate-800/80 bg-[#0F131B] flex flex-wrap items-center gap-2.5"
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New sermon callout headline (e.g. Grace Greater Than Our Failure)..."
          className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
        />
        <input
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Kicker label"
          className="w-44 px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
        />
        <button
          type="submit"
          disabled={!title.trim()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Callout
        </button>
      </form>

      {/* Cue Rows */}
      <div className="divide-y divide-slate-800/70">
        {cues.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-slate-500">
            No items in the service cue. Add a sermon callout above or click “Add Cue” on any Bible passage.
          </div>
        ) : (
          cues.map((item, idx) => {
            const isActive = item.id === activeCueId;
            return (
              <div
                key={item.id}
                className={`px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 transition-colors ${
                  isActive ? 'bg-red-950/20' : 'hover:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <span className="font-mono text-xs text-slate-500 tabular-nums w-6 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-display font-semibold text-sm text-slate-100 truncate">
                        {item.title}
                      </p>
                      {isActive && (
                        <span className="font-mono text-[11px] font-semibold text-red-400">
                          ON AIR
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{item.subtitle}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onMoveCue(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move cue up"
                    className="p-1.5 rounded border border-slate-800 text-slate-400 hover:text-slate-100 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveCue(idx, 1)}
                    disabled={idx === cues.length - 1}
                    aria-label="Move cue down"
                    className="p-1.5 rounded border border-slate-800 text-slate-400 hover:text-slate-100 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onCuePreview(item)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 text-slate-200 hover:border-slate-500 transition-colors"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => onPushLiveCue(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors"
                  >
                    <Play className="w-3 h-3" />
                    Go Live
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveCue(item.id)}
                    aria-label="Remove cue"
                    className="p-1.5 rounded border border-slate-800 text-slate-500 hover:text-red-300 hover:border-red-900/60"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
