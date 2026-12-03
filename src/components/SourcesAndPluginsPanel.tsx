import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Sliders,
  Trash2,
  Unlock,
} from 'lucide-react';
import { FlStudioAudioMixer } from './FlStudioAudioMixer';
import {
  ObsConnectionState,
  PluginSettings,
  SceneSource,
  SourceKind,
  SourceLayout,
  TransitionType,
} from '../types/studio';

interface SourcesAndPluginsPanelProps {
  sources: SceneSource[];
  onAddSource: (src: SceneSource) => void;
  onUpdateSource: (id: string, patch: Partial<SceneSource>) => void;
  onMoveSource: (index: number, direction: -1 | 1) => void;
  onRemoveSource: (id: string) => void;
  plugins: PluginSettings;
  onUpdatePlugins: (next: PluginSettings) => void;
  obsState: ObsConnectionState;
  onToggleObsSceneItem: (sceneItemId: number, enabled: boolean) => void;
  onToggleVirtualCam: () => void;
  onToggleReplayBuffer: () => void;
  onSaveReplayBuffer: () => void;
  availableAudioInputs: MediaDeviceInfo[];
  selectedMicId: string;
  onSelectMicId: (deviceId: string) => void;
  autoHideRemainingSec: number | null;
}

type DockTab = 'sources' | 'fl-audio' | 'plugins';

export function SourcesAndPluginsPanel({
  sources,
  onAddSource,
  onUpdateSource,
  onMoveSource,
  onRemoveSource,
  plugins,
  onUpdatePlugins,
  obsState,
  onToggleObsSceneItem,
  onToggleVirtualCam,
  onToggleReplayBuffer,
  onSaveReplayBuffer,
  availableAudioInputs,
  selectedMicId,
  onSelectMicId,
  autoHideRemainingSec,
}: SourcesAndPluginsPanelProps) {
  const [tab, setTab] = useState<DockTab>('sources');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add Source Form State
  const [newKind, setNewKind] = useState<SourceKind>('text');
  const [newName, setNewName] = useState('');
  const [newLayout, setNewLayout] = useState<SourceLayout>('full');
  const [newText, setNewText] = useState('WELCOME TO WORSHIP');
  const [newTextColor, setNewTextColor] = useState('#FCD34D');
  const [newColorValue, setNewColorValue] = useState('#0F172A');
  const [newUrl, setNewUrl] = useState('');
  const [newImageDataUrl, setNewImageDataUrl] = useState('');

  function handleCreateSource(e: React.FormEvent) {
    e.preventDefault();
    const defaultNames: Record<SourceKind, string> = {
      'audio-fl-studio': 'FL Studio ASIO Audio Bus',
      webcam: 'Video Capture Device',
      screen: 'Display / Slides Capture',
      image: 'Image / Logo Graphic',
      text: 'Text (GDI+)',
      color: 'Color Source',
      browser: 'Browser Source',
      'rhema-overlay': 'Rhema AI Scripture Layer',
    };

    const created: SceneSource = {
      id: `src-${Date.now()}`,
      name: newName.trim() || defaultNames[newKind],
      kind: newKind,
      visible: true,
      locked: false,
      opacity: 100,
      layout: newKind === 'text' && newLayout === 'full' ? 'banner' : newLayout,
      textContent: newKind === 'text' ? newText : undefined,
      textColor: newKind === 'text' ? newTextColor : undefined,
      colorValue: newKind === 'color' ? newColorValue : undefined,
      browserUrl: newKind === 'browser' ? newUrl : undefined,
      imageUrl:
        newKind === 'image'
          ? newImageDataUrl || newUrl || '/src/assets/images/scripture_ambient_backdrop_1796306106874.jpg'
          : undefined,
    };

    onAddSource(created);
    setNewName('');
    setNewUrl('');
    setNewImageDataUrl('');
    setShowAddForm(false);
  }

  function handleImageUpload(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <section className="p-4 rounded-xl bg-[#121721] border border-slate-800/90 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#0B0E14] rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => setTab('sources')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'sources'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sources ({sources.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('fl-audio')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'fl-audio'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            FL Studio Audio
          </button>
          <button
            type="button"
            onClick={() => setTab('plugins')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'plugins'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All Plugins
          </button>
        </div>

        {tab === 'sources' && (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Source
          </button>
        )}
      </div>

      {tab === 'sources' && (
        <div className="space-y-3">
          {showAddForm && (
            <form
              onSubmit={handleCreateSource}
              className="p-3.5 rounded-lg bg-[#0B0E14] border border-amber-500/40 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Source Type</label>
                  <select
                    value={newKind}
                    onChange={(e) => setNewKind(e.target.value as SourceKind)}
                    className="w-full px-2.5 py-2 text-xs bg-[#121721] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="text">Text (GDI+ / FreeType)</option>
                    <option value="image">Image / Logo Slide</option>
                    <option value="webcam">Video Capture Device (Webcam)</option>
                    <option value="screen">Display / Window Capture</option>
                    <option value="browser">Browser Source (URL)</option>
                    <option value="color">Color Source Mat</option>
                    <option value="audio-fl-studio">Audio Input (FL Studio ASIO)</option>
                    <option value="rhema-overlay">Rhema AI Scripture Layer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Source Name</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Pulpit Cam PIP"
                    className="w-full px-2.5 py-2 text-xs bg-[#121721] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Placement</label>
                  <select
                    value={newLayout}
                    onChange={(e) => setNewLayout(e.target.value as SourceLayout)}
                    className="w-full px-2.5 py-2 text-xs bg-[#121721] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="full">Full Frame (16:9)</option>
                    <option value="pip-tr">PIP Top-Right</option>
                    <option value="pip-bl">PIP Bottom-Left</option>
                    <option value="banner">Top Header Banner</option>
                  </select>
                </div>
              </div>

              {newKind === 'text' && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    value={newText}
                    onChange={(e) => setNewText(e.target.value)}
                    placeholder="Overlay text..."
                    className="sm:col-span-3 px-2.5 py-2 text-xs bg-[#121721] border border-slate-800 rounded-lg text-slate-100"
                  />
                  <input
                    type="color"
                    value={newTextColor}
                    onChange={(e) => setNewTextColor(e.target.value)}
                    aria-label="Text color"
                    className="w-full h-9 rounded bg-[#121721] border border-slate-800 cursor-pointer"
                  />
                </div>
              )}

              {newKind === 'color' && (
                <div className="flex items-center gap-3">
                  <label className="text-xs text-slate-400">Mat Color:</label>
                  <input
                    type="color"
                    value={newColorValue}
                    onChange={(e) => setNewColorValue(e.target.value)}
                    className="w-16 h-8 rounded bg-[#121721] border border-slate-800 cursor-pointer"
                  />
                </div>
              )}

              {(newKind === 'browser' || newKind === 'image') && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    placeholder={
                      newKind === 'browser'
                        ? 'https://example.com/widget'
                        : 'Image URL or upload file...'
                    }
                    className="flex-1 min-w-[200px] px-2.5 py-2 text-xs bg-[#121721] border border-slate-800 rounded-lg text-slate-100"
                  />
                  {newKind === 'image' && (
                    <label className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-[#121721] text-slate-200 hover:border-slate-500 cursor-pointer">
                      Upload Image
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload(e.target.files?.[0])}
                      />
                    </label>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 text-white"
                >
                  Create Source
                </button>
              </div>
            </form>
          )}

          {/* Active Scene Sources List */}
          <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg bg-[#0D1119]">
            {sources.map((src, idx) => (
              <div
                key={src.id}
                className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onUpdateSource(src.id, { visible: !src.visible })}
                    aria-label={src.visible ? 'Hide source' : 'Show source'}
                    className={`p-1 rounded ${
                      src.visible ? 'text-amber-400' : 'text-slate-600'
                    }`}
                  >
                    {src.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSource(src.id, { locked: !src.locked })}
                    aria-label={src.locked ? 'Unlock source' : 'Lock source'}
                    className={`p-1 rounded ${
                      src.locked ? 'text-amber-500' : 'text-slate-600 hover:text-slate-400'
                    }`}
                  >
                    {src.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-medium truncate ${
                        src.visible ? 'text-slate-100' : 'text-slate-500 line-through'
                      }`}
                    >
                      {src.name}
                    </p>
                    <p className="text-[10px] font-mono text-slate-500">
                      {src.kind} · {src.layout} · {src.opacity}%
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {src.kind !== 'rhema-overlay' && src.kind !== 'audio-fl-studio' && (
                    <select
                      value={src.layout}
                      disabled={src.locked}
                      onChange={(e) =>
                        onUpdateSource(src.id, { layout: e.target.value as SourceLayout })
                      }
                      aria-label="Source layout"
                      className="px-1.5 py-1 text-[11px] bg-[#0B0E14] border border-slate-800 rounded text-slate-300 disabled:opacity-40"
                    >
                      <option value="full">Full</option>
                      <option value="pip-tr">PIP TR</option>
                      <option value="pip-bl">PIP BL</option>
                      <option value="banner">Banner</option>
                    </select>
                  )}

                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveSource(idx, -1)}
                    aria-label="Move source down"
                    className="p-1 rounded border border-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sources.length - 1}
                    onClick={() => onMoveSource(idx, 1)}
                    aria-label="Move source up"
                    className="p-1 rounded border border-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={src.locked}
                    onClick={() => onRemoveSource(src.id)}
                    aria-label="Remove source"
                    className="p-1 rounded border border-slate-800 text-slate-500 hover:text-red-300 disabled:opacity-30"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Connected OBS Scene Items */}
          {obsState.status === 'connected' && obsState.sceneItems.length > 0 && (
            <div className="pt-2 border-t border-slate-800/80 space-y-2">
              <p className="text-[11px] font-medium text-slate-400">
                OBS Scene Items ({obsState.currentProgramScene})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {obsState.sceneItems.map((item) => (
                  <button
                    key={item.sceneItemId}
                    type="button"
                    onClick={() =>
                      onToggleObsSceneItem(item.sceneItemId, !item.sceneItemEnabled)
                    }
                    className={`px-2.5 py-1.5 rounded border text-left flex items-center justify-between text-xs ${
                      item.sceneItemEnabled
                        ? 'bg-emerald-950/30 border-emerald-700/50 text-slate-100'
                        : 'bg-[#0B0E14] border-slate-800 text-slate-500'
                    }`}
                  >
                    <span className="truncate">{item.sourceName}</span>
                    {item.sceneItemEnabled ? (
                      <Eye className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'fl-audio' && (
        <FlStudioAudioMixer
          audioState={plugins.audio}
          onChange={(nextAudio) => onUpdatePlugins({ ...plugins, audio: nextAudio })}
          availableAudioInputs={availableAudioInputs}
          selectedMicId={selectedMicId}
          onSelectMicId={onSelectMicId}
        />
      )}

      {tab === 'plugins' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Plugin 1: Color Grading & Filter Pipeline */}
          <div className="p-3.5 rounded-lg bg-[#0D1119] border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-3.5 h-3.5 text-amber-400" />
                <h4 className="text-xs font-semibold text-slate-100">
                  Color Correction Filter
                </h4>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdatePlugins({
                    ...plugins,
                    colorFilter: { brightness: 100, contrast: 100, saturate: 100, warmth: 0 },
                  })
                }
                className="text-[11px] text-amber-400 hover:underline"
              >
                Reset
              </button>
            </div>

            <div className="space-y-2 text-[11px]">
              {(
                [
                  { key: 'brightness', label: 'Brightness', min: 60, max: 140, unit: '%' },
                  { key: 'contrast', label: 'Contrast', min: 60, max: 140, unit: '%' },
                  { key: 'saturate', label: 'Saturation', min: 0, max: 180, unit: '%' },
                  { key: 'warmth', label: 'Warmth', min: 0, max: 50, unit: '%' },
                ] as const
              ).map((slider) => (
                <div key={slider.key} className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 w-20">{slider.label}</span>
                  <input
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    value={plugins.colorFilter[slider.key]}
                    onChange={(e) =>
                      onUpdatePlugins({
                        ...plugins,
                        colorFilter: {
                          ...plugins.colorFilter,
                          [slider.key]: Number(e.target.value),
                        },
                      })
                    }
                    className="flex-1 accent-amber-500"
                  />
                  <span className="font-mono text-slate-300 w-10 text-right tabular-nums">
                    {plugins.colorFilter[slider.key]}
                    {slider.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Plugin 2: Transitions, Auto-Hide & Safe Guides */}
          <div className="p-3.5 rounded-lg bg-[#0D1119] border border-slate-800 space-y-3">
            <h4 className="text-xs font-semibold text-slate-100">
              Scene Transitions & Automation Plugins
            </h4>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Transition</label>
                <select
                  value={plugins.transition.type}
                  onChange={(e) =>
                    onUpdatePlugins({
                      ...plugins,
                      transition: {
                        ...plugins.transition,
                        type: e.target.value as TransitionType,
                      },
                    })
                  }
                  className="w-full px-2 py-1.5 text-xs bg-[#0B0E14] border border-slate-800 rounded text-slate-200"
                >
                  <option value="fade">Fade</option>
                  <option value="cut">Cut</option>
                  <option value="slide">Slide</option>
                  <option value="dip-black">Dip to Black</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Duration (ms)</label>
                <input
                  type="number"
                  min={0}
                  max={2000}
                  step={50}
                  value={plugins.transition.durationMs}
                  onChange={(e) =>
                    onUpdatePlugins({
                      ...plugins,
                      transition: {
                        ...plugins.transition,
                        durationMs: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full px-2 py-1.5 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded text-slate-200 tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-300">
                Overlay Auto-Hide Timer
                {autoHideRemainingSec !== null && (
                  <span className="ml-2 font-mono text-amber-400 tabular-nums">
                    ({autoHideRemainingSec}s)
                  </span>
                )}
              </span>
              <select
                value={plugins.autoHideSeconds}
                onChange={(e) =>
                  onUpdatePlugins({
                    ...plugins,
                    autoHideSeconds: Number(e.target.value) as PluginSettings['autoHideSeconds'],
                  })
                }
                className="px-2 py-1.5 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded text-slate-200"
              >
                <option value={0}>Manual</option>
                <option value={15}>15 sec</option>
                <option value={30}>30 sec</option>
                <option value={45}>45 sec</option>
                <option value={60}>60 sec</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  onUpdatePlugins({ ...plugins, safeMargins: !plugins.safeMargins })
                }
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded border ${
                  plugins.safeMargins
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                    : 'bg-[#0B0E14] border-slate-800 text-slate-400'
                }`}
              >
                Safe Margin Guides {plugins.safeMargins ? 'On' : 'Off'}
              </button>

              {obsState.status === 'connected' && (
                <>
                  <button
                    type="button"
                    onClick={onToggleVirtualCam}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded border ${
                      obsState.isVirtualCamActive
                        ? 'bg-red-600/20 border-red-500/50 text-red-200'
                        : 'bg-[#0B0E14] border-slate-800 text-slate-300'
                    }`}
                  >
                    Virtual Cam {obsState.isVirtualCamActive ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleReplayBuffer}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded border ${
                      obsState.isReplayBufferActive
                        ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300'
                        : 'bg-[#0B0E14] border-slate-800 text-slate-300'
                    }`}
                  >
                    Replay Buffer {obsState.isReplayBufferActive ? 'On' : 'Off'}
                  </button>
                  {obsState.isReplayBufferActive && (
                    <button
                      type="button"
                      onClick={onSaveReplayBuffer}
                      className="px-2.5 py-1.5 text-[11px] font-semibold rounded bg-amber-600 text-white"
                    >
                      Save Replay
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
