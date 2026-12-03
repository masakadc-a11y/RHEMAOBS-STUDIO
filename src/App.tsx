import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  EyeOff,
  Layers,
  Radio,
} from 'lucide-react';
import { BroadcastCanvas } from './components/BroadcastCanvas';
import { ObsConnectionPanel } from './components/ObsConnectionPanel';
import { ObsSettingsView } from './components/ObsSettingsView';
import { OverlayOutputView } from './components/OverlayOutputView';
import { RhemaBiblePanel } from './components/RhemaBiblePanel';
import { ServiceCuePanel } from './components/ServiceCuePanel';
import { SourcesAndPluginsPanel } from './components/SourcesAndPluginsPanel';
import {
  CURATED_PASSAGES,
  DEFAULT_OBS_SETTINGS,
  DEFAULT_PLUGIN_SETTINGS,
  DEFAULT_SCENES,
  DEFAULT_SCENE_SOURCES,
  INITIAL_SERVICE_CUE,
} from './data/seedScriptures';
import { ObsBridgeClient } from './services/obsWebSocket';
import {
  CueItem,
  FontScale,
  ObsConnectionState,
  ObsSettings,
  OverlayBroadcastState,
  OverlayMode,
  OverlaySermonPoint,
  OverlayStyle,
  OverlayVersePayload,
  PluginSettings,
  SceneSource,
  StudioScene,
} from './types/studio';

type WorkspaceView = 'studio' | 'scripture' | 'cue' | 'obs';

const INITIAL_VERSE: OverlayVersePayload = {
  reference: CURATED_PASSAGES[0].reference,
  translation: CURATED_PASSAGES[0].translation,
  text: CURATED_PASSAGES[0].verses.slice(0, 2).map((v) => v.text).join(' '),
  themeLabel: CURATED_PASSAGES[0].themeLabel,
};

const INITIAL_SERMON_POINT: OverlaySermonPoint = {
  title: 'Walking in the Light of the Word',
  subtitle: 'Sunday Morning Teaching',
};

function loadSavedJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const isOverlayRoute =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('output') === 'overlay';

  if (isOverlayRoute) {
    return <OverlayOutputView />;
  }

  return <StudioWorkspace />;
}

function StudioWorkspace() {
  const [view, setView] = useState<WorkspaceView>('studio');
  const [scenes] = useState<StudioScene[]>(DEFAULT_SCENES);

  // Scene Sources (layered per scene)
  const [sceneSourcesMap, setSceneSourcesMap] = useState<Record<string, SceneSource[]>>(() =>
    loadSavedJson('rhemaobs-scene-sources', DEFAULT_SCENE_SOURCES)
  );

  // Broadcast Plugins & FL Studio Audio Rack
  const [plugins, setPlugins] = useState<PluginSettings>(() =>
    loadSavedJson('rhemaobs-plugins', DEFAULT_PLUGIN_SETTINGS)
  );

  // All OBS Studio Settings
  const [obsSettings, setObsSettings] = useState<ObsSettings>(() =>
    loadSavedJson('rhemaobs-obs-settings', DEFAULT_OBS_SETTINGS)
  );

  // Preview (Next) state
  const [previewSceneId, setPreviewSceneId] = useState<string>(DEFAULT_SCENES[0].id);
  const [previewMode, setPreviewMode] = useState<OverlayMode>('lower-third');
  const [previewVerse, setPreviewVerse] = useState<OverlayVersePayload | null>(INITIAL_VERSE);
  const [previewSermonPoint, setPreviewSermonPoint] = useState<OverlaySermonPoint | null>(
    INITIAL_SERMON_POINT
  );

  // Program (Live On Air) state
  const [programSceneId, setProgramSceneId] = useState<string>(DEFAULT_SCENES[0].id);
  const [programMode, setProgramMode] = useState<OverlayMode>('lower-third');
  const [programVerse, setProgramVerse] = useState<OverlayVersePayload | null>(INITIAL_VERSE);
  const [programSermonPoint, setProgramSermonPoint] = useState<OverlaySermonPoint | null>(
    INITIAL_SERMON_POINT
  );

  // Global Broadcast Typography & Overlay Styling
  const [overlayStyle, setOverlayStyle] = useState<OverlayStyle>('sanctuary-dark');
  const [fontScale, setFontScale] = useState<FontScale>('standard');
  const [showBackdropInOverlay, setShowBackdropInOverlay] = useState(false);

  // Auto-hide countdown
  const [autoHideRemainingSec, setAutoHideRemainingSec] = useState<number | null>(null);

  // Service Cue List
  const [cues, setCues] = useState<CueItem[]>(INITIAL_SERVICE_CUE);
  const [activeCueId, setActiveCueId] = useState<string | null>(INITIAL_SERVICE_CUE[1]?.id ?? null);

  // Local Media Streams & Audio Devices
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [availableAudioInputs, setAvailableAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // OBS WebSocket v5 State
  const [obsState, setObsState] = useState<ObsConnectionState>({
    status: 'disconnected',
    url: 'ws://localhost:4455',
    scenes: [],
    sceneItems: [],
    isStreaming: false,
    isRecording: false,
    isVirtualCamActive: false,
    isReplayBufferActive: false,
  });

  const obsClientRef = useRef<ObsBridgeClient | null>(null);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  const previewScene = scenes.find((s) => s.id === previewSceneId) ?? scenes[0];
  const programScene = scenes.find((s) => s.id === programSceneId) ?? scenes[0];

  const previewSources = sceneSourcesMap[previewSceneId] ?? [];
  const programSources = sceneSourcesMap[programSceneId] ?? [];

  // Persist user configurations
  useEffect(() => {
    try {
      localStorage.setItem('rhemaobs-scene-sources', JSON.stringify(sceneSourcesMap));
    } catch {
      // ignore storage quota errors
    }
  }, [sceneSourcesMap]);

  useEffect(() => {
    try {
      localStorage.setItem('rhemaobs-plugins', JSON.stringify(plugins));
    } catch {
      // ignore
    }
  }, [plugins]);

  useEffect(() => {
    try {
      localStorage.setItem('rhemaobs-obs-settings', JSON.stringify(obsSettings));
    } catch {
      // ignore
    }
  }, [obsSettings]);

  // Enumerate local audio input devices (e.g. FL Studio ASIO, microphones)
  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const refreshDevices = () => {
      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => {
          setAvailableAudioInputs(devices.filter((d) => d.kind === 'audioinput'));
        })
        .catch(() => {});
    };
    refreshDevices();
    navigator.mediaDevices.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices.removeEventListener?.('devicechange', refreshDevices);
    };
  }, []);

  // Broadcast live Program state to Browser Source / SSE / BroadcastChannel
  const syncLiveOverlay = useCallback(
    (nextState: {
      mode: OverlayMode;
      style: OverlayStyle;
      fontScale: FontScale;
      verse: OverlayVersePayload | null;
      sermonPoint: OverlaySermonPoint | null;
      scene: StudioScene;
      sources: SceneSource[];
      showBackdrop: boolean;
      colorFilter: PluginSettings['colorFilter'];
      transition: PluginSettings['transition'];
    }) => {
      const payload: OverlayBroadcastState = {
        updatedAt: Date.now(),
        mode: nextState.mode,
        style: nextState.style,
        fontScale: nextState.fontScale,
        verse: nextState.verse,
        sermonPoint: nextState.sermonPoint,
        activeSceneId: nextState.scene.id,
        activeSceneName: nextState.scene.name,
        backdropImage: nextState.scene.backdropImage,
        showBackdropInOverlay: nextState.showBackdrop,
        sources: nextState.sources,
        colorFilter: nextState.colorFilter,
        transition: nextState.transition,
      };

      broadcastChannelRef.current?.postMessage(payload);
      fetch('/api/overlay/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {});
    },
    []
  );

  useEffect(() => {
    if ('BroadcastChannel' in window) {
      broadcastChannelRef.current = new BroadcastChannel('rhemaobs-overlay');
    }

    obsClientRef.current = new ObsBridgeClient({
      onStatus: (status, errorMessage) => {
        setObsState((prev) => ({ ...prev, status, errorMessage }));
      },
      onIdentified: (info) => {
        setObsState((prev) => ({
          ...prev,
          status: 'connected',
          obsVersion: info.obsWebSocketVersion,
          scenes: info.scenes,
          sceneItems: info.sceneItems,
          currentProgramScene: info.currentProgramScene,
          currentPreviewScene: info.currentPreviewScene,
          isStreaming: info.isStreaming,
          isRecording: info.isRecording,
          isVirtualCamActive: info.isVirtualCamActive,
          isReplayBufferActive: info.isReplayBufferActive,
          errorMessage: undefined,
        }));
      },
      onSceneChanged: (sceneName, sceneItems) => {
        setObsState((prev) => ({ ...prev, currentProgramScene: sceneName, sceneItems }));
      },
      onSceneItemsUpdated: (sceneItems) => {
        setObsState((prev) => ({ ...prev, sceneItems }));
      },
      onStreamStateChanged: (active) => {
        setObsState((prev) => ({ ...prev, isStreaming: active }));
      },
      onRecordStateChanged: (active) => {
        setObsState((prev) => ({ ...prev, isRecording: active }));
      },
      onVirtualCamStateChanged: (active) => {
        setObsState((prev) => ({ ...prev, isVirtualCamActive: active }));
      },
      onReplayBufferStateChanged: (active) => {
        setObsState((prev) => ({ ...prev, isReplayBufferActive: active }));
      },
    });

    return () => {
      broadcastChannelRef.current?.close();
      obsClientRef.current?.disconnect();
      cameraStream?.getTracks().forEach((t) => t.stop());
      screenStream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Re-sync overlay whenever Program state or style changes
  useEffect(() => {
    syncLiveOverlay({
      mode: programMode,
      style: overlayStyle,
      fontScale,
      verse: programVerse,
      sermonPoint: programSermonPoint,
      scene: programScene,
      sources: programSources,
      showBackdrop: showBackdropInOverlay,
      colorFilter: plugins.colorFilter,
      transition: plugins.transition,
    });
  }, [
    programMode,
    overlayStyle,
    fontScale,
    programVerse,
    programSermonPoint,
    programScene,
    programSources,
    showBackdropInOverlay,
    plugins.colorFilter,
    plugins.transition,
    syncLiveOverlay,
  ]);

  // Lower-third Auto-Hide Timer Plugin
  useEffect(() => {
    if (plugins.autoHideSeconds === 0 || programMode === 'hidden') {
      setAutoHideRemainingSec(null);
      return;
    }

    setAutoHideRemainingSec(plugins.autoHideSeconds);
    const interval = setInterval(() => {
      setAutoHideRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          setProgramMode('hidden');
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [plugins.autoHideSeconds, programMode, programVerse, programSermonPoint]);

  const handleTransitionToProgram = useCallback(() => {
    setProgramSceneId(previewSceneId);
    setProgramMode(previewMode);
    setProgramVerse(previewVerse);
    setProgramSermonPoint(previewSermonPoint);

    if (obsState.status === 'connected' && previewScene.obsSceneName) {
      if (obsState.scenes.includes(previewScene.obsSceneName)) {
        obsClientRef.current?.setProgramScene(previewScene.obsSceneName).catch(() => {});
      }
      const obsTransName =
        plugins.transition.type === 'cut' ? 'Cut' : 'Fade';
      obsClientRef.current
        ?.setTransition(obsTransName, plugins.transition.durationMs)
        .catch(() => {});
    }
  }, [
    previewSceneId,
    previewMode,
    previewVerse,
    previewSermonPoint,
    obsState.status,
    obsState.scenes,
    previewScene.obsSceneName,
    plugins.transition.type,
    plugins.transition.durationMs,
  ]);

  const handleStepCue = useCallback(
    (delta: -1 | 1) => {
      if (cues.length === 0) return;
      const currentIdx = cues.findIndex((c) => c.id === activeCueId);
      const nextIdx =
        currentIdx === -1
          ? 0
          : Math.max(0, Math.min(cues.length - 1, currentIdx + delta));
      const item = cues[nextIdx];
      setActiveCueId(item.id);
      if (item.sceneId) {
        setPreviewSceneId(item.sceneId);
        setProgramSceneId(item.sceneId);
      }
      if (item.overlayMode) {
        setPreviewMode(item.overlayMode);
        setProgramMode(item.overlayMode);
      }
      if (item.verse) {
        setPreviewVerse(item.verse);
        setProgramVerse(item.verse);
      }
      if (item.sermonPoint) {
        setPreviewSermonPoint(item.sermonPoint);
        setProgramSermonPoint(item.sermonPoint);
      }
    },
    [cues, activeCueId]
  );

  // Global Studio Hotkeys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === obsSettings.hotkeys.transition) {
        e.preventDefault();
        handleTransitionToProgram();
      } else if (e.key === obsSettings.hotkeys.clearOverlay) {
        e.preventDefault();
        setProgramMode('hidden');
      } else if (e.key === obsSettings.hotkeys.nextCue) {
        e.preventDefault();
        handleStepCue(1);
      } else if (e.key === obsSettings.hotkeys.prevCue) {
        e.preventDefault();
        handleStepCue(-1);
      } else if (e.key === obsSettings.hotkeys.toggleStream && obsState.status === 'connected') {
        e.preventDefault();
        obsClientRef.current?.toggleStream().catch(() => {});
      } else if (e.key === obsSettings.hotkeys.toggleRecord && obsState.status === 'connected') {
        e.preventDefault();
        obsClientRef.current?.toggleRecord().catch(() => {});
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [obsSettings.hotkeys, obsState.status, handleTransitionToProgram, handleStepCue]);

  function handleCueVerse(verse: OverlayVersePayload, mode?: OverlayMode) {
    setPreviewVerse(verse);
    if (mode) {
      setPreviewMode(mode);
    } else if (previewMode === 'hidden' || previewMode === 'sermon-point') {
      setPreviewMode('lower-third');
    }
  }

  function handlePushLiveVerse(verse: OverlayVersePayload, mode?: OverlayMode) {
    const nextMode =
      mode ?? (programMode === 'hidden' || programMode === 'sermon-point' ? 'lower-third' : programMode);
    setPreviewVerse(verse);
    setPreviewMode(nextMode);
    setProgramVerse(verse);
    setProgramMode(nextMode);
  }

  function handleCueSermonPoint(point: OverlaySermonPoint) {
    setPreviewSermonPoint(point);
    setPreviewMode('sermon-point');
  }

  function handlePushLiveSermonPoint(point: OverlaySermonPoint) {
    setPreviewSermonPoint(point);
    setPreviewMode('sermon-point');
    setProgramSermonPoint(point);
    setProgramMode('sermon-point');
  }

  function handleAddToCue(verse: OverlayVersePayload) {
    const newCue: CueItem = {
      id: `cue-${Date.now()}`,
      type: 'scripture',
      title: verse.reference,
      subtitle: `${verse.translation} · ${verse.themeLabel ?? 'Scripture'}`,
      verse,
      sceneId: previewSceneId,
      overlayMode: previewMode === 'hidden' ? 'lower-third' : previewMode,
    };
    setCues((prev) => [...prev, newCue]);
  }

  function handleCueItemPreview(item: CueItem) {
    if (item.sceneId) setPreviewSceneId(item.sceneId);
    if (item.overlayMode) setPreviewMode(item.overlayMode);
    if (item.verse) setPreviewVerse(item.verse);
    if (item.sermonPoint) setPreviewSermonPoint(item.sermonPoint);
  }

  function handlePushLiveCueItem(item: CueItem) {
    setActiveCueId(item.id);
    if (item.sceneId) {
      setPreviewSceneId(item.sceneId);
      setProgramSceneId(item.sceneId);
    }
    if (item.overlayMode) {
      setPreviewMode(item.overlayMode);
      setProgramMode(item.overlayMode);
    }
    if (item.verse) {
      setPreviewVerse(item.verse);
      setProgramVerse(item.verse);
    }
    if (item.sermonPoint) {
      setPreviewSermonPoint(item.sermonPoint);
      setProgramSermonPoint(item.sermonPoint);
    }
  }

  async function toggleLocalCamera() {
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      setCameraStream(null);
      return;
    }
    try {
      setMediaError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setCameraStream(stream);
      setPreviewSceneId('scene-camera');
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'Camera access was denied or unavailable.'
      );
    }
  }

  async function toggleScreenShare() {
    if (screenStream) {
      screenStream.getTracks().forEach((t) => t.stop());
      setScreenStream(null);
      return;
    }
    try {
      setMediaError(null);
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      stream.getVideoTracks()[0].onended = () => setScreenStream(null);
      setScreenStream(stream);
    } catch (err) {
      setMediaError(
        err instanceof Error ? err.message : 'Screen capture was cancelled or unavailable.'
      );
    }
  }

  // Source Layer CRUD for active Preview Scene
  function handleAddSource(src: SceneSource) {
    setSceneSourcesMap((prev) => ({
      ...prev,
      [previewSceneId]: [...(prev[previewSceneId] ?? []), src],
    }));
    if (src.kind === 'webcam' && !cameraStream) {
      toggleLocalCamera();
    } else if (src.kind === 'screen' && !screenStream) {
      toggleScreenShare();
    }

    // If connected to OBS WebSocket and text/color/browser, create matching OBS input
    if (obsState.status === 'connected' && obsState.currentProgramScene) {
      if (src.kind === 'color') {
        obsClientRef.current
          ?.createInput(obsState.currentProgramScene, src.name, 'color_source_v3', {
            color: 0xff1e293b,
          })
          .catch(() => {});
      } else if (src.kind === 'browser' && src.browserUrl) {
        obsClientRef.current
          ?.createInput(obsState.currentProgramScene, src.name, 'browser_source', {
            url: src.browserUrl,
            width: 1920,
            height: 1080,
          })
          .catch(() => {});
      }
    }
  }

  function handleUpdateSource(id: string, patch: Partial<SceneSource>) {
    setSceneSourcesMap((prev) => ({
      ...prev,
      [previewSceneId]: (prev[previewSceneId] ?? []).map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    }));
  }

  function handleMoveSource(index: number, direction: -1 | 1) {
    setSceneSourcesMap((prev) => {
      const list = [...(prev[previewSceneId] ?? [])];
      const target = index + direction;
      if (target < 0 || target >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(target, 0, moved);
      return { ...prev, [previewSceneId]: list };
    });
  }

  function handleRemoveSource(id: string) {
    setSceneSourcesMap((prev) => ({
      ...prev,
      [previewSceneId]: (prev[previewSceneId] ?? []).filter((s) => s.id !== id),
    }));
  }

  const effectiveSafeMargins = plugins.safeMargins || obsSettings.general.showSafeMargins;

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-slate-800/90 bg-[#0E121A] px-6 py-3.5 flex items-center justify-between gap-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setView('studio');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
        >
          RhemaOBS
        </a>

        <nav className="flex items-center gap-6 overflow-x-auto">
          {(
            [
              { id: 'studio', label: 'Studio Deck' },
              { id: 'scripture', label: 'Scripture' },
              { id: 'cue', label: 'Service Cue' },
              { id: 'obs', label: 'OBS & Settings' },
            ] as const
          ).map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                  active
                    ? 'text-amber-400 border-amber-400'
                    : 'text-slate-400 border-transparent hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <a
            href="/?output=overlay"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Launch Overlay
          </a>
        </div>
      </header>

      {mediaError && (
        <div className="mx-6 mt-4 px-4 py-2.5 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200 flex items-center justify-between gap-4">
          <span>{mediaError}</span>
          <button
            type="button"
            onClick={() => setMediaError(null)}
            className="text-red-300 hover:text-white font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-6 py-5">
        {view === 'studio' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
            {/* Left 7 Columns: OBS Studio Monitors + Scenes + Sources / FL Studio Audio / Plugins */}
            <div className="xl:col-span-7 flex flex-col gap-5">
              {/* Dual Monitor Deck */}
              <div className="p-4 rounded-xl bg-[#121721] border border-slate-800/90 space-y-4">
                <div
                  className={`grid grid-cols-1 ${
                    obsSettings.general.studioMode ? 'md:grid-cols-2' : ''
                  } gap-4`}
                >
                  {obsSettings.general.studioMode && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-display font-semibold text-amber-400">
                          Preview (Next)
                        </span>
                        <span className="text-slate-400 truncate max-w-[200px]">
                          {previewScene.name}
                        </span>
                      </div>
                      <div className="rounded-lg overflow-hidden border border-amber-500/40">
                        <BroadcastCanvas
                          mode={previewMode}
                          style={overlayStyle}
                          fontScale={fontScale}
                          verse={previewVerse}
                          sermonPoint={previewSermonPoint}
                          backdropImage={previewScene.backdropImage}
                          sources={previewSources}
                          colorFilter={plugins.colorFilter}
                          transitionType={plugins.transition.type}
                          transitionDurationMs={plugins.transition.durationMs}
                          safeMargins={effectiveSafeMargins}
                          cameraStream={cameraStream}
                          screenStream={screenStream}
                          label={obsSettings.general.showMonitorLabels ? 'PREVIEW' : undefined}
                        />
                      </div>
                    </div>
                  )}

                  {/* Program Monitor */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-display font-semibold text-red-400">
                        Program (On Air)
                      </span>
                      <span className="text-slate-400 truncate max-w-[200px]">
                        {programScene.name} · {obsSettings.video.outputResolution} @{' '}
                        {obsSettings.video.fps}fps
                      </span>
                    </div>
                    <div className="rounded-lg overflow-hidden border border-red-500/50">
                      <BroadcastCanvas
                        mode={programMode}
                        style={overlayStyle}
                        fontScale={fontScale}
                        verse={programVerse}
                        sermonPoint={programSermonPoint}
                        backdropImage={programScene.backdropImage}
                        sources={programSources}
                        colorFilter={plugins.colorFilter}
                        transitionType={plugins.transition.type}
                        transitionDurationMs={plugins.transition.durationMs}
                        cameraStream={cameraStream}
                        screenStream={screenStream}
                        label={obsSettings.general.showMonitorLabels ? 'PROGRAM' : undefined}
                      />
                    </div>
                  </div>
                </div>

                {/* Transition & Cue Step Controls */}
                <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTransitionToProgram}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      Transition ({obsSettings.hotkeys.transition})
                    </button>
                    <button
                      type="button"
                      onClick={() => setProgramMode('hidden')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-[#0B0E14] text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      Clear Overlay
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStepCue(-1)}
                      className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-800 bg-[#0B0E14] text-slate-300 hover:border-slate-600"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Prev Cue
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepCue(1)}
                      className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-800 bg-[#0B0E14] text-slate-300 hover:border-slate-600"
                    >
                      Next Cue
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Scenes + Overlay Formatting Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <section className="p-4 rounded-xl bg-[#121721] border border-slate-800/90 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-amber-400" />
                      <h3 className="font-display font-semibold text-sm text-slate-100">
                        Broadcast Scenes
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {obsState.status === 'connected' ? 'OBS Linked' : 'Studio Local'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {scenes.map((scene) => {
                      const isPreview = previewSceneId === scene.id;
                      const isProgram = programSceneId === scene.id;
                      return (
                        <button
                          key={scene.id}
                          type="button"
                          onClick={() => setPreviewSceneId(scene.id)}
                          className={`p-2.5 rounded-lg border text-left transition-colors ${
                            isProgram
                              ? 'bg-red-950/35 border-red-500/60 text-slate-100'
                              : isPreview
                                ? 'bg-amber-500/12 border-amber-500/50 text-slate-100'
                                : 'bg-[#0B0E14] border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <p className="text-xs font-medium truncate">{scene.name}</p>
                          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {isProgram ? 'Program' : isPreview ? 'Preview' : scene.sourceType}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {obsState.status === 'connected' && obsState.scenes.length > 0 && (
                    <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                      <p className="text-[11px] text-slate-400">OBS Studio Scenes</p>
                      <div className="flex flex-wrap gap-1.5">
                        {obsState.scenes.map((name) => (
                          <button
                            key={name}
                            type="button"
                            onClick={() => obsClientRef.current?.setProgramScene(name)}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors ${
                              obsState.currentProgramScene === name
                                ? 'bg-red-600/25 border-red-500/60 text-red-200'
                                : 'bg-[#0B0E14] border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            {name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                <section className="p-4 rounded-xl bg-[#121721] border border-slate-800/90 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-semibold text-sm text-slate-100">
                      Overlay Formatting
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">
                      {obsSettings.audio.engine}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] text-slate-400">Layout Mode</label>
                    <div className="grid grid-cols-4 gap-1 p-1 bg-[#0B0E14] rounded-lg border border-slate-800">
                      {(
                        [
                          { id: 'lower-third', label: 'Lower 3rd' },
                          { id: 'full-scripture', label: 'Full Slide' },
                          { id: 'sermon-point', label: 'Callout' },
                          { id: 'hidden', label: 'Off' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setPreviewMode(m.id);
                            setProgramMode(m.id);
                          }}
                          className={`py-1.5 px-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                            programMode === m.id
                              ? 'bg-slate-800 text-amber-300'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[11px] text-slate-400">Graphic Theme</label>
                      <select
                        value={overlayStyle}
                        onChange={(e) => setOverlayStyle(e.target.value as OverlayStyle)}
                        className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500/70"
                      >
                        <option value="sanctuary-dark">Sanctuary Dark</option>
                        <option value="alabaster-light">Alabaster Light</option>
                        <option value="translucent-glass">Translucent Glass</option>
                        <option value="chroma-green">Chroma Green (#00b140)</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[11px] text-slate-400">Type Scale</label>
                      <select
                        value={fontScale}
                        onChange={(e) => setFontScale(e.target.value as FontScale)}
                        className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500/70"
                      >
                        <option value="compact">Compact</option>
                        <option value="standard">Standard</option>
                        <option value="large">Large Sanctuary</option>
                      </select>
                    </div>
                  </div>
                </section>
              </div>

              {/* Sources, FL Studio Audio Mixer & All Plugins Dock */}
              <SourcesAndPluginsPanel
                sources={previewSources}
                onAddSource={handleAddSource}
                onUpdateSource={handleUpdateSource}
                onMoveSource={handleMoveSource}
                onRemoveSource={handleRemoveSource}
                plugins={plugins}
                onUpdatePlugins={setPlugins}
                obsState={obsState}
                onToggleObsSceneItem={(sceneItemId, enabled) => {
                  if (obsState.currentProgramScene) {
                    obsClientRef.current
                      ?.setSceneItemEnabled(obsState.currentProgramScene, sceneItemId, enabled)
                      .catch(() => {});
                  }
                }}
                onToggleVirtualCam={() => obsClientRef.current?.toggleVirtualCam().catch(() => {})}
                onToggleReplayBuffer={() =>
                  obsClientRef.current?.toggleReplayBuffer().catch(() => {})
                }
                onSaveReplayBuffer={() => obsClientRef.current?.saveReplayBuffer().catch(() => {})}
                availableAudioInputs={availableAudioInputs}
                selectedMicId={obsSettings.audio.micDeviceId}
                onSelectMicId={(deviceId) =>
                  setObsSettings((prev) => ({
                    ...prev,
                    audio: { ...prev.audio, micDeviceId: deviceId },
                  }))
                }
                autoHideRemainingSec={autoHideRemainingSec}
              />
            </div>

            {/* Right 5 Columns: Rhema AI Bible Live Workstation */}
            <div className="xl:col-span-5 min-h-[700px] flex flex-col">
              <RhemaBiblePanel
                activeVerse={programVerse}
                onCueVerse={handleCueVerse}
                onPushLiveVerse={handlePushLiveVerse}
                onCueSermonPoint={handleCueSermonPoint}
                onPushLiveSermonPoint={handlePushLiveSermonPoint}
                onAddToCue={handleAddToCue}
              />
            </div>
          </div>
        )}

        {view === 'scripture' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 min-h-[700px] flex flex-col">
              <RhemaBiblePanel
                activeVerse={programVerse}
                onCueVerse={handleCueVerse}
                onPushLiveVerse={handlePushLiveVerse}
                onCueSermonPoint={handleCueSermonPoint}
                onPushLiveSermonPoint={handlePushLiveSermonPoint}
                onAddToCue={handleAddToCue}
              />
            </div>
            <div className="lg:col-span-4 space-y-4">
              <div className="p-4 rounded-xl bg-[#121721] border border-slate-800/90 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-semibold text-red-400">
                    Live Program Output
                  </span>
                  <span className="font-mono text-slate-400">{programMode}</span>
                </div>
                <div className="rounded-lg overflow-hidden border border-red-500/40">
                  <BroadcastCanvas
                    mode={programMode}
                    style={overlayStyle}
                    fontScale={fontScale}
                    verse={programVerse}
                    sermonPoint={programSermonPoint}
                    backdropImage={programScene.backdropImage}
                    sources={programSources}
                    colorFilter={plugins.colorFilter}
                    cameraStream={cameraStream}
                    screenStream={screenStream}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setProgramMode('hidden')}
                  className="w-full py-2 text-xs font-medium rounded-lg border border-slate-700 bg-[#0B0E14] text-slate-300 hover:text-white"
                >
                  Clear Live Overlay
                </button>
              </div>
            </div>
          </div>
        )}

        {view === 'cue' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <ServiceCuePanel
                cues={cues}
                activeCueId={activeCueId}
                onCuePreview={handleCueItemPreview}
                onPushLiveCue={handlePushLiveCueItem}
                onAddSermonCue={(title, subtitle, mode) => {
                  const newItem: CueItem = {
                    id: `cue-${Date.now()}`,
                    type: 'sermon-point',
                    title,
                    subtitle,
                    sermonPoint: { title, subtitle },
                    overlayMode: mode,
                  };
                  setCues((prev) => [...prev, newItem]);
                }}
                onMoveCue={(index, direction) => {
                  setCues((prev) => {
                    const target = index + direction;
                    if (target < 0 || target >= prev.length) return prev;
                    const copy = [...prev];
                    const [moved] = copy.splice(index, 1);
                    copy.splice(target, 0, moved);
                    return copy;
                  });
                }}
                onRemoveCue={(id) => {
                  setCues((prev) => prev.filter((c) => c.id !== id));
                }}
              />
            </div>
            <div className="lg:col-span-4 space-y-4">
              <div className="p-4 rounded-xl bg-[#121721] border border-slate-800/90 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-semibold text-red-400">
                    Program Monitor
                  </span>
                  <button
                    type="button"
                    onClick={() => handleStepCue(1)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    Step Next
                  </button>
                </div>
                <div className="rounded-lg overflow-hidden border border-red-500/40">
                  <BroadcastCanvas
                    mode={programMode}
                    style={overlayStyle}
                    fontScale={fontScale}
                    verse={programVerse}
                    sermonPoint={programSermonPoint}
                    backdropImage={programScene.backdropImage}
                    sources={programSources}
                    colorFilter={plugins.colorFilter}
                    cameraStream={cameraStream}
                    screenStream={screenStream}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'obs' && (
          <div className="space-y-6">
            <ObsConnectionPanel
              obsState={obsState}
              onConnectObs={(url, pwd) => {
                setObsState((prev) => ({ ...prev, url }));
                obsClientRef.current?.connect(url, pwd);
              }}
              onDisconnectObs={() => obsClientRef.current?.disconnect()}
              onSelectObsScene={(name) => obsClientRef.current?.setProgramScene(name)}
              onToggleObsStream={() => obsClientRef.current?.toggleStream()}
              onToggleObsRecord={() => obsClientRef.current?.toggleRecord()}
              hasLocalCamera={Boolean(cameraStream)}
              onToggleCamera={toggleLocalCamera}
              hasScreenShare={Boolean(screenStream)}
              onToggleScreenShare={toggleScreenShare}
              showBackdropInOverlay={showBackdropInOverlay}
              onToggleBackdropInOverlay={setShowBackdropInOverlay}
            />

            <ObsSettingsView
              settings={obsSettings}
              onChange={(next) => {
                setObsSettings(next);
                setPlugins((p) => ({
                  ...p,
                  safeMargins: next.general.showSafeMargins,
                  audio: {
                    ...p.audio,
                    bufferSamples: next.audio.asioBufferSamples,
                  },
                }));
              }}
              obsStatus={obsState.status}
              availableAudioInputs={availableAudioInputs}
              onSyncVideoToObs={async () => {
                const [bw, bh] = obsSettings.video.baseResolution.split('x').map(Number);
                const [ow, oh] = obsSettings.video.outputResolution.split('x').map(Number);
                const fpsNum = obsSettings.video.fps === '29.97' ? 30000 : Number(obsSettings.video.fps);
                const fpsDen = obsSettings.video.fps === '29.97' ? 1001 : 1;
                await obsClientRef.current?.setVideoSettings({
                  baseWidth: bw,
                  baseHeight: bh,
                  outputWidth: ow,
                  outputHeight: oh,
                  fpsNumerator: fpsNum,
                  fpsDenominator: fpsDen,
                });
              }}
              onSyncStreamToObs={async () => {
                await obsClientRef.current?.setStreamServiceSettings(
                  obsSettings.stream.serverUrl,
                  obsSettings.stream.streamKey
                );
              }}
            />
          </div>
        )}
      </main>
    </div>
  );
}
