import { useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Monitor,
  MonitorOff,
  Radio,
  VideoOff,
} from 'lucide-react';
import { ObsConnectionState } from '../types/studio';

interface ObsConnectionPanelProps {
  obsState: ObsConnectionState;
  onConnectObs: (url: string, password: string) => void;
  onDisconnectObs: () => void;
  onSelectObsScene: (sceneName: string) => void;
  onToggleObsStream: () => void;
  onToggleObsRecord: () => void;
  hasLocalCamera: boolean;
  onToggleCamera: () => void;
  hasScreenShare: boolean;
  onToggleScreenShare: () => void;
  showBackdropInOverlay: boolean;
  onToggleBackdropInOverlay: (val: boolean) => void;
}

export function ObsConnectionPanel({
  obsState,
  onConnectObs,
  onDisconnectObs,
  onSelectObsScene,
  onToggleObsStream,
  onToggleObsRecord,
  hasLocalCamera,
  onToggleCamera,
  hasScreenShare,
  onToggleScreenShare,
  showBackdropInOverlay,
  onToggleBackdropInOverlay,
}: ObsConnectionPanelProps) {
  const [wsUrl, setWsUrl] = useState(obsState.url || 'ws://localhost:4455');
  const [password, setPassword] = useState('');
  const [copied, setCopied] = useState(false);

  const overlayUrl = `${window.location.origin}/?output=overlay`;

  async function handleCopyOverlayUrl() {
    try {
      await navigator.clipboard.writeText(overlayUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* OBS Studio Browser Source Integration */}
      <section className="p-5 rounded-xl bg-[#121721] border border-slate-800/90 space-y-4">
        <div>
          <h3 className="font-display font-semibold text-base text-slate-100">
            OBS Studio Browser Source Output
          </h3>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            Add this clean 1920×1080 overlay URL as a Browser Source in OBS Studio. Any scripture, sermon point, or style change pushed to Program syncs automatically.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={overlayUrl}
            aria-label="OBS Browser Source URL"
            className="flex-1 px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-200 select-all"
          />
          <button
            type="button"
            onClick={handleCopyOverlayUrl}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-amber-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy URL'}
          </button>
          <a
            href="/?output=overlay"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-amber-600 hover:bg-amber-500 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Launch
          </a>
        </div>

        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-200">
              Include Scene Backdrop in Browser Source
            </p>
            <p className="text-[11px] text-slate-500">
              Keep disabled for transparent overlay over OBS cameras; enable for standalone projector display.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleBackdropInOverlay(!showBackdropInOverlay)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showBackdropInOverlay
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                : 'bg-[#0B0E14] border-slate-700 text-slate-400'
            }`}
          >
            {showBackdropInOverlay ? 'Backdrop On' : 'Transparent'}
          </button>
        </div>

        {/* Local Capture Devices */}
        <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
          <h4 className="text-xs font-semibold text-slate-300">
            Local Video Feeds for Studio Monitor
          </h4>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleCamera}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                hasLocalCamera
                  ? 'bg-red-600/20 border-red-500/60 text-red-200'
                  : 'bg-[#0B0E14] border-slate-700 text-slate-200 hover:border-slate-500'
              }`}
            >
              {hasLocalCamera ? <VideoOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
              {hasLocalCamera ? 'Stop Camera' : 'Connect Webcam'}
            </button>
            <button
              type="button"
              onClick={onToggleScreenShare}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                hasScreenShare
                  ? 'bg-red-600/20 border-red-500/60 text-red-200'
                  : 'bg-[#0B0E14] border-slate-700 text-slate-200 hover:border-slate-500'
              }`}
            >
              {hasScreenShare ? <MonitorOff className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
              {hasScreenShare ? 'Stop Screen Capture' : 'Capture Screen / Slides'}
            </button>
          </div>
        </div>
      </section>

      {/* Direct OBS WebSocket v5 Remote Control */}
      <section className="p-5 rounded-xl bg-[#121721] border border-slate-800/90 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display font-semibold text-base text-slate-100">
              OBS WebSocket v5 Bridge
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Connect directly to OBS Studio (Tools → WebSocket Server Settings) to switch OBS scenes and control streaming/recording from RhemaOBS.
            </p>
          </div>
          <span
            className={`text-xs font-mono px-2 py-1 rounded border whitespace-nowrap shrink-0 ${
              obsState.status === 'connected'
                ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
                : obsState.status === 'error'
                  ? 'bg-red-950/50 border-red-800/60 text-red-300'
                  : 'bg-[#0B0E14] border-slate-800 text-slate-400'
            }`}
          >
            {obsState.status === 'connected'
              ? 'Connected'
              : obsState.status === 'connecting'
                ? 'Connecting'
                : obsState.status === 'error'
                  ? 'Error'
                  : 'Disconnected'}
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (obsState.status === 'connected') {
              onDisconnectObs();
            } else {
              onConnectObs(wsUrl.trim(), password);
            }
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                WebSocket URL
              </label>
              <input
                type="text"
                value={wsUrl}
                onChange={(e) => setWsUrl(e.target.value)}
                placeholder="ws://localhost:4455"
                disabled={obsState.status === 'connected'}
                className="w-full px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 disabled:opacity-60 focus:outline-none focus:border-amber-500/70"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Server Password (Optional)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="OBS WebSocket password"
                disabled={obsState.status === 'connected'}
                className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 disabled:opacity-60 focus:outline-none focus:border-amber-500/70"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                obsState.status === 'connected'
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-100'
                  : 'bg-amber-600 hover:bg-amber-500 text-white'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              {obsState.status === 'connected' ? 'Disconnect OBS' : 'Connect to OBS'}
            </button>

            {obsState.status === 'connected' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleObsStream}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    obsState.isStreaming
                      ? 'bg-red-600 text-white'
                      : 'bg-[#0B0E14] border border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  {obsState.isStreaming ? 'Stop Stream' : 'Start Stream'}
                </button>
                <button
                  type="button"
                  onClick={onToggleObsRecord}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    obsState.isRecording
                      ? 'bg-red-600 text-white'
                      : 'bg-[#0B0E14] border border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  {obsState.isRecording ? 'Stop Rec' : 'Start Rec'}
                </button>
              </div>
            )}
          </div>
        </form>

        {obsState.errorMessage && (
          <div className="px-3 py-2 rounded-lg bg-red-950/40 border border-red-800/60 text-xs text-red-200">
            {obsState.errorMessage}
          </div>
        )}

        {obsState.status === 'connected' && obsState.scenes.length > 0 && (
          <div className="pt-3 border-t border-slate-800/80 space-y-2">
            <h4 className="text-xs font-semibold text-slate-300">
              Live OBS Scenes ({obsState.scenes.length})
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {obsState.scenes.map((sceneName) => {
                const isActive = obsState.currentProgramScene === sceneName;
                return (
                  <button
                    key={sceneName}
                    type="button"
                    onClick={() => onSelectObsScene(sceneName)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-left truncate transition-colors ${
                      isActive
                        ? 'bg-red-600/20 border-red-500/60 text-red-200'
                        : 'bg-[#0B0E14] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {sceneName}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
