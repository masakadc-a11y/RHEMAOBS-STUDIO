import { useState } from 'react';
import { Check, Download, Eye, EyeOff, RotateCcw } from 'lucide-react';
import { DEFAULT_OBS_SETTINGS } from '../data/seedScriptures';
import { ObsConnectionStatus, ObsSettings } from '../types/studio';

interface ObsSettingsViewProps {
  settings: ObsSettings;
  onChange: (next: ObsSettings) => void;
  obsStatus: ObsConnectionStatus;
  onSyncVideoToObs: () => Promise<void>;
  onSyncStreamToObs: () => Promise<void>;
  availableAudioInputs: MediaDeviceInfo[];
}

type SettingsCategory =
  | 'general'
  | 'stream'
  | 'output'
  | 'audio'
  | 'video'
  | 'hotkeys'
  | 'advanced';

const CATEGORIES: { id: SettingsCategory; label: string }[] = [
  { id: 'general', label: 'General' },
  { id: 'stream', label: 'Stream' },
  { id: 'output', label: 'Output' },
  { id: 'audio', label: 'Audio (FL Studio)' },
  { id: 'video', label: 'Video' },
  { id: 'hotkeys', label: 'Hotkeys' },
  { id: 'advanced', label: 'Advanced' },
];

export function ObsSettingsView({
  settings,
  onChange,
  obsStatus,
  onSyncVideoToObs,
  onSyncStreamToObs,
  availableAudioInputs,
}: ObsSettingsViewProps) {
  const [category, setCategory] = useState<SettingsCategory>('general');
  const [showKey, setShowKey] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  function notify(msg: string) {
    setSyncNotice(msg);
    setTimeout(() => setSyncNotice(null), 2600);
  }

  function handleExportProfile() {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rhemaobs-profile.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="rounded-xl bg-[#121721] border border-slate-800/90 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold text-base text-slate-100">
            OBS Studio Settings
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure stream endpoints, encoders, FL Studio ASIO audio routing, canvas video specs, hotkeys, and color space.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {syncNotice && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-300 mr-2">
              <Check className="w-3.5 h-3.5" />
              {syncNotice}
            </span>
          )}
          <button
            type="button"
            onClick={handleExportProfile}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-slate-500"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => {
              onChange(DEFAULT_OBS_SETTINGS);
              notify('Restored OBS defaults');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-[#0B0E14] text-slate-300 hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 min-h-[420px]">
        {/* Category Sidebar */}
        <aside className="md:col-span-3 border-b md:border-b-0 md:border-r border-slate-800/90 bg-[#0E121A] p-3 flex md:flex-col gap-1 overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-2 text-xs font-medium rounded-lg text-left transition-colors whitespace-nowrap shrink-0 ${
                category === cat.id
                  ? 'bg-amber-600/15 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40 border border-transparent'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </aside>

        {/* Settings Body */}
        <div className="md:col-span-9 p-5 space-y-5">
          {category === 'general' && (
            <div className="space-y-4">
              <h3 className="font-display font-semibold text-sm text-slate-100">
                General Workspace Preferences
              </h3>
              <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg bg-[#0D1119]">
                {(
                  [
                    {
                      key: 'studioMode',
                      title: 'Enable Studio Mode (Dual Preview & Program Monitors)',
                      desc: 'Stage next scenes and verses in Preview before transitioning to Program.',
                    },
                    {
                      key: 'showSafeMargins',
                      title: 'Show Broadcast Title-Safe & Action-Safe Guides',
                      desc: 'Displays 90% and 93% dashed margin frames on Preview monitor.',
                    },
                    {
                      key: 'showMonitorLabels',
                      title: 'Show Monitor Corner Labels (PREVIEW / PROGRAM)',
                      desc: 'Displays monitor overlays in the studio deck (never shown on Browser Source).',
                    },
                    {
                      key: 'confirmStreamStop',
                      title: 'Require Confirmation Before Stopping Live Stream',
                      desc: 'Prevents accidental stream termination during active services.',
                    },
                    {
                      key: 'autoReconnectObs',
                      title: 'Auto-Reconnect OBS WebSocket on Startup',
                      desc: 'Automatically attempts handshake with saved ws://localhost:4455 target.',
                    },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="px-4 py-3 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-medium text-slate-100">{item.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.general[item.key]}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          general: { ...settings.general, [item.key]: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-amber-500 shrink-0"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {category === 'stream' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display font-semibold text-sm text-slate-100">
                  Stream Destination
                </h3>
                {obsStatus === 'connected' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onSyncStreamToObs();
                      notify('Stream settings pushed to OBS');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 text-white"
                  >
                    Apply to Connected OBS
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Service</label>
                  <select
                    value={settings.stream.service}
                    onChange={(e) => {
                      const service = e.target.value as ObsSettings['stream']['service'];
                      const serverDefaults: Record<ObsSettings['stream']['service'], string> = {
                        'YouTube - RTMPS': 'rtmps://a.rtmp.youtube.com/live2',
                        Twitch: 'rtmp://live.twitch.tv/app',
                        'Facebook Live': 'rtmps://live-api-s.facebook.com:443/rtmp/',
                        'Restream.io': 'rtmp://live.restream.io/live',
                        Custom: settings.stream.serverUrl,
                      };
                      onChange({
                        ...settings,
                        stream: {
                          ...settings.stream,
                          service,
                          serverUrl: serverDefaults[service],
                        },
                      });
                    }}
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="YouTube - RTMPS">YouTube - RTMPS</option>
                    <option value="Twitch">Twitch</option>
                    <option value="Facebook Live">Facebook Live</option>
                    <option value="Restream.io">Restream.io</option>
                    <option value="Custom">Custom RTMP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Server URL</label>
                  <input
                    type="text"
                    value={settings.stream.serverUrl}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        stream: { ...settings.stream, serverUrl: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Stream Key</label>
                <div className="flex items-center gap-2">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={settings.stream.streamKey}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        stream: { ...settings.stream, streamKey: e.target.value },
                      })
                    }
                    placeholder="Enter RTMP stream key..."
                    className="flex-1 px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-700 bg-[#0B0E14] text-slate-300"
                  >
                    {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          )}

          {category === 'output' && (
            <div className="space-y-4">
              <h3 className="font-display font-semibold text-sm text-slate-100">
                Output, Encoding & Recording
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Output Mode</label>
                  <select
                    value={settings.output.mode}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        output: {
                          ...settings.output,
                          mode: e.target.value as 'Simple' | 'Advanced',
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="Simple">Simple</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Video Encoder</label>
                  <select
                    value={settings.output.encoder}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        output: {
                          ...settings.output,
                          encoder: e.target.value as ObsSettings['output']['encoder'],
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="Hardware (NVENC H.264)">Hardware (NVENC H.264)</option>
                    <option value="Apple VT H.264">Apple VT H.264</option>
                    <option value="Software (x264)">Software (x264)</option>
                    <option value="AV1">AV1</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Rate Control</label>
                  <select
                    value={settings.output.rateControl}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        output: {
                          ...settings.output,
                          rateControl: e.target.value as 'CBR' | 'VBR' | 'CQP',
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="CBR">CBR</option>
                    <option value="VBR">VBR</option>
                    <option value="CQP">CQP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Video Bitrate (kbps)</label>
                  <input
                    type="number"
                    min={1000}
                    max={25000}
                    step={500}
                    value={settings.output.videoBitrateKbps}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        output: { ...settings.output, videoBitrateKbps: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Audio Bitrate (kbps)</label>
                  <select
                    value={settings.output.audioBitrateKbps}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        output: { ...settings.output, audioBitrateKbps: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 tabular-nums"
                  >
                    <option value={128}>128 kbps</option>
                    <option value={160}>160 kbps</option>
                    <option value={192}>192 kbps</option>
                    <option value={256}>256 kbps</option>
                    <option value={320}>320 kbps</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Keyframe Interval (s)</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={settings.output.keyframeIntervalSec}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        output: {
                          ...settings.output,
                          keyframeIntervalSec: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Recording Format</label>
                  <select
                    value={settings.output.recordingFormat}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        output: {
                          ...settings.output,
                          recordingFormat: e.target.value as 'mkv' | 'mp4' | 'mov',
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="mkv">Matroska (.mkv)</option>
                    <option value="mp4">MPEG-4 (.mp4)</option>
                    <option value="mov">QuickTime (.mov)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">Recording Path</label>
                  <input
                    type="text"
                    value={settings.output.recordingPath}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        output: { ...settings.output, recordingPath: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  />
                </div>
              </div>
            </div>
          )}

          {category === 'audio' && (
            <div className="space-y-4">
              <h3 className="font-display font-semibold text-sm text-slate-100">
                Audio Routing — FL Studio ASIO Engine
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Primary Audio Engine</label>
                  <select
                    value={settings.audio.engine}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        audio: {
                          ...settings.audio,
                          engine: e.target.value as ObsSettings['audio']['engine'],
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-amber-300"
                  >
                    <option value="FL Studio ASIO">FL Studio ASIO</option>
                    <option value="ASIO4ALL Bridge">ASIO4ALL Bridge</option>
                    <option value="WASAPI / CoreAudio">WASAPI / CoreAudio</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">ASIO Buffer Size</label>
                  <select
                    value={settings.audio.asioBufferSamples}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        audio: {
                          ...settings.audio,
                          asioBufferSamples: Number(
                            e.target.value
                          ) as ObsSettings['audio']['asioBufferSamples'],
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 tabular-nums"
                  >
                    <option value={64}>64 samples (1.3 ms)</option>
                    <option value={128}>128 samples (2.7 ms)</option>
                    <option value={256}>256 samples (5.3 ms)</option>
                    <option value={512}>512 samples (10.7 ms)</option>
                    <option value={1024}>1024 samples (21.3 ms)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">FL Studio Bus Assignment</label>
                  <input
                    type="text"
                    value={settings.audio.flMasterBus}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        audio: { ...settings.audio, flMasterBus: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Sample Rate & Channels</label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={settings.audio.sampleRate}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          audio: {
                            ...settings.audio,
                            sampleRate: e.target.value as '48 kHz' | '44.1 kHz',
                          },
                        })
                      }
                      className="px-2.5 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                    >
                      <option value="48 kHz">48 kHz</option>
                      <option value="44.1 kHz">44.1 kHz</option>
                    </select>
                    <select
                      value={settings.audio.channels}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          audio: {
                            ...settings.audio,
                            channels: e.target.value as 'Stereo' | 'Mono',
                          },
                        })
                      }
                      className="px-2.5 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                    >
                      <option value="Stereo">Stereo</option>
                      <option value="Mono">Mono</option>
                    </select>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-400 mb-1">
                    Hardware / FL Studio ASIO Input Device
                  </label>
                  <select
                    value={settings.audio.micDeviceId}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        audio: { ...settings.audio, micDeviceId: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="default">System Default / FL Studio ASIO</option>
                    {availableAudioInputs.map((d) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Audio Device ${d.deviceId.slice(0, 6)}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {category === 'video' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display font-semibold text-sm text-slate-100">
                  Video Canvas & Frame Rate
                </h3>
                {obsStatus === 'connected' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onSyncVideoToObs();
                      notify('Video settings applied to OBS');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 text-white"
                  >
                    Apply to Connected OBS
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Base (Canvas) Resolution
                  </label>
                  <select
                    value={settings.video.baseResolution}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        video: {
                          ...settings.video,
                          baseResolution: e.target.value as ObsSettings['video']['baseResolution'],
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 tabular-nums"
                  >
                    <option value="1920x1080">1920x1080 (16:9 Full HD)</option>
                    <option value="3840x2160">3840x2160 (16:9 4K UHD)</option>
                    <option value="1280x720">1280x720 (16:9 HD)</option>
                    <option value="1080x1920">1080x1920 (9:16 Vertical)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Output (Scaled) Resolution
                  </label>
                  <select
                    value={settings.video.outputResolution}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        video: {
                          ...settings.video,
                          outputResolution: e.target.value as ObsSettings['video']['outputResolution'],
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 tabular-nums"
                  >
                    <option value="1920x1080">1920x1080</option>
                    <option value="1280x720">1280x720</option>
                    <option value="854x480">854x480</option>
                    <option value="1080x1920">1080x1920</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Downscale Filter</label>
                  <select
                    value={settings.video.downscaleFilter}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        video: {
                          ...settings.video,
                          downscaleFilter: e.target.value as ObsSettings['video']['downscaleFilter'],
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="Lanczos (36 samples)">Lanczos (Sharpened scaling, 36 samples)</option>
                    <option value="Bicubic (16 samples)">Bicubic (16 samples)</option>
                    <option value="Bilinear">Bilinear (Fastest)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Common FPS Values</label>
                  <select
                    value={settings.video.fps}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        video: {
                          ...settings.video,
                          fps: e.target.value as ObsSettings['video']['fps'],
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 tabular-nums"
                  >
                    <option value="60">60 FPS</option>
                    <option value="30">30 FPS</option>
                    <option value="29.97">29.97 FPS (NTSC)</option>
                    <option value="24">24 FPS (Cinema)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {category === 'hotkeys' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display font-semibold text-sm text-slate-100">
                  Studio Keyboard Hotkeys
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Press any shortcut key while focused on an action box to rebind. Active across the Studio Deck.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    { key: 'transition', label: 'Transition Preview to Program' },
                    { key: 'clearOverlay', label: 'Clear Live Scripture Overlay' },
                    { key: 'nextCue', label: 'Step to Next Service Cue' },
                    { key: 'prevCue', label: 'Step to Previous Service Cue' },
                    { key: 'toggleStream', label: 'Start / Stop OBS Stream' },
                    { key: 'toggleRecord', label: 'Start / Stop OBS Recording' },
                  ] as const
                ).map((hk) => (
                  <div
                    key={hk.key}
                    className="p-3 rounded-lg bg-[#0D1119] border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <span className="text-xs text-slate-200">{hk.label}</span>
                    <input
                      type="text"
                      readOnly
                      value={settings.hotkeys[hk.key]}
                      onKeyDown={(e) => {
                        e.preventDefault();
                        onChange({
                          ...settings,
                          hotkeys: { ...settings.hotkeys, [hk.key]: e.key },
                        });
                      }}
                      className="w-24 px-2 py-1 text-center text-xs font-mono bg-[#0B0E14] border border-slate-700 rounded text-amber-300 cursor-pointer focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {category === 'advanced' && (
            <div className="space-y-4">
              <h3 className="font-display font-semibold text-sm text-slate-100">
                Advanced Color & Network Settings
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Color Format</label>
                  <select
                    value={settings.advanced.colorFormat}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        advanced: {
                          ...settings.advanced,
                          colorFormat: e.target.value as ObsSettings['advanced']['colorFormat'],
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="NV12">NV12 (8-bit, 4:2:0)</option>
                    <option value="I420">I420</option>
                    <option value="P010">P010 (10-bit HDR)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Color Space</label>
                  <select
                    value={settings.advanced.colorSpace}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        advanced: {
                          ...settings.advanced,
                          colorSpace: e.target.value as ObsSettings['advanced']['colorSpace'],
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="Rec. 709">Rec. 709</option>
                    <option value="sRGB">sRGB</option>
                    <option value="Rec. 2100 (PQ)">Rec. 2100 (PQ)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Color Range</label>
                  <select
                    value={settings.advanced.colorRange}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        advanced: {
                          ...settings.advanced,
                          colorRange: e.target.value as 'Limited' | 'Full',
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100"
                  >
                    <option value="Limited">Limited (Broadcast)</option>
                    <option value="Full">Full (0-255)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Stream Delay (Seconds)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={settings.advanced.streamDelaySec}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        advanced: {
                          ...settings.advanced,
                          streamDelaySec: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 tabular-nums"
                  />
                </div>

                <div className="space-y-2 pt-5">
                  <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.advanced.dynamicBitrate}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          advanced: { ...settings.advanced, dynamicBitrate: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-amber-500"
                    />
                    Dynamically change bitrate to manage congestion
                  </label>
                  <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.advanced.lowLatencyNetwork}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          advanced: {
                            ...settings.advanced,
                            lowLatencyNetwork: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 accent-amber-500"
                    />
                    Enable low-latency network optimization
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
