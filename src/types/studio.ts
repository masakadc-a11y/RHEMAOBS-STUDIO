export type OverlayMode = 'hidden' | 'lower-third' | 'full-scripture' | 'sermon-point';

export type OverlayStyle =
  | 'sanctuary-dark'
  | 'alabaster-light'
  | 'translucent-glass'
  | 'chroma-green';

export type FontScale = 'compact' | 'standard' | 'large';

export type TransitionType = 'cut' | 'fade' | 'slide' | 'dip-black';

export type SourceKind =
  | 'rhema-overlay'
  | 'webcam'
  | 'screen'
  | 'image'
  | 'text'
  | 'color'
  | 'browser'
  | 'audio-fl-studio';

export type SourceLayout = 'full' | 'pip-tr' | 'pip-bl' | 'banner';

export interface SceneSource {
  id: string;
  name: string;
  kind: SourceKind;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0 to 100
  layout: SourceLayout;
  textContent?: string;
  textColor?: string;
  colorValue?: string;
  imageUrl?: string;
  browserUrl?: string;
  deviceId?: string;
}

export interface ColorFilterSettings {
  brightness: number; // 50 - 150
  contrast: number; // 50 - 150
  saturate: number; // 0 - 200
  warmth: number; // 0 - 60
}

export interface FlStudioRackState {
  asioDriver: 'FL Studio ASIO' | 'ASIO4ALL v2' | 'WASAPI Shared' | 'CoreAudio Loopback';
  bufferSamples: 64 | 128 | 256 | 512 | 1024;
  masterGainDb: number;
  micGainDb: number;
  padGainDb: number;
  muted: boolean;
  eqLowDb: number;
  eqMidDb: number;
  eqHighDb: number;
  limiterEnabled: boolean;
  limiterThresholdDb: number;
  reverbMix: number; // 0 to 100
  noiseGateEnabled: boolean;
}

export interface PluginSettings {
  autoHideSeconds: 0 | 15 | 30 | 45 | 60;
  autoCueDetectedVerse: boolean;
  safeMargins: boolean;
  colorFilter: ColorFilterSettings;
  audio: FlStudioRackState;
  transition: {
    type: TransitionType;
    durationMs: number;
  };
}

export interface ObsSettings {
  general: {
    studioMode: boolean;
    confirmStreamStop: boolean;
    autoReconnectObs: boolean;
    showSafeMargins: boolean;
    showMonitorLabels: boolean;
  };
  stream: {
    service: 'YouTube - RTMPS' | 'Twitch' | 'Facebook Live' | 'Restream.io' | 'Custom';
    serverUrl: string;
    streamKey: string;
  };
  output: {
    mode: 'Simple' | 'Advanced';
    encoder: 'Hardware (NVENC H.264)' | 'Apple VT H.264' | 'Software (x264)' | 'AV1';
    videoBitrateKbps: number;
    audioBitrateKbps: number;
    rateControl: 'CBR' | 'VBR' | 'CQP';
    keyframeIntervalSec: number;
    recordingFormat: 'mkv' | 'mp4' | 'mov';
    recordingPath: string;
    replayBufferSec: number;
  };
  audio: {
    engine: 'FL Studio ASIO' | 'WASAPI / CoreAudio' | 'ASIO4ALL Bridge';
    asioBufferSamples: 64 | 128 | 256 | 512 | 1024;
    flMasterBus: string;
    sampleRate: '48 kHz' | '44.1 kHz';
    channels: 'Stereo' | 'Mono';
    micDeviceId: string;
    monitoringDevice: string;
    noiseSuppression: boolean;
    compressor: boolean;
    gainDb: number;
  };
  video: {
    baseResolution: '1920x1080' | '3840x2160' | '1280x720' | '1080x1920';
    outputResolution: '1920x1080' | '1280x720' | '854x480' | '1080x1920';
    downscaleFilter: 'Lanczos (36 samples)' | 'Bicubic (16 samples)' | 'Bilinear';
    fps: '60' | '30' | '29.97' | '24';
  };
  hotkeys: {
    transition: string;
    clearOverlay: string;
    nextCue: string;
    prevCue: string;
    toggleStream: string;
    toggleRecord: string;
  };
  advanced: {
    colorFormat: 'NV12' | 'I420' | 'P010';
    colorSpace: 'Rec. 709' | 'sRGB' | 'Rec. 2100 (PQ)';
    colorRange: 'Limited' | 'Full';
    streamDelaySec: number;
    dynamicBitrate: boolean;
    lowLatencyNetwork: boolean;
  };
}

export interface BibleVerse {
  number: number;
  text: string;
}

export interface ScripturePassage {
  reference: string;
  book: string;
  chapter: number;
  translation: string;
  themeLabel?: string;
  summary?: string;
  verses: BibleVerse[];
}

export interface OverlayVersePayload {
  reference: string;
  translation: string;
  text: string;
  themeLabel?: string;
}

export interface OverlaySermonPoint {
  title: string;
  subtitle: string;
}

export interface StudioScene {
  id: string;
  name: string;
  sourceType: 'backdrop' | 'webcam' | 'screen' | 'obs-remote';
  backdropImage: string;
  defaultOverlayMode: OverlayMode;
  obsSceneName?: string;
}

export interface OverlayBroadcastState {
  updatedAt: number;
  mode: OverlayMode;
  style: OverlayStyle;
  fontScale: FontScale;
  verse: OverlayVersePayload | null;
  sermonPoint: OverlaySermonPoint | null;
  activeSceneId: string;
  activeSceneName: string;
  backdropImage: string;
  showBackdropInOverlay: boolean;
  sources?: SceneSource[];
  colorFilter?: ColorFilterSettings;
  transition?: {
    type: TransitionType;
    durationMs: number;
  };
}

export interface DetectedVerseCandidate {
  reference: string;
  translation: string;
  matchType: 'explicit' | 'quote' | 'allusion';
  cuePhrase: string;
  themeLabel: string;
  text: string;
}

export interface ExegesisResult {
  historicalContext: string;
  keyWords: {
    original: string;
    transliteration: string;
    language: string;
    meaning: string;
  }[];
  crossReferences: {
    reference: string;
    connection: string;
  }[];
  sermonPoints: OverlaySermonPoint[];
}

export interface CueItem {
  id: string;
  type: 'scripture' | 'sermon-point' | 'scene';
  title: string;
  subtitle: string;
  verse?: OverlayVersePayload;
  sermonPoint?: OverlaySermonPoint;
  sceneId?: string;
  overlayMode?: OverlayMode;
}

export type ObsConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface ObsSceneItemInfo {
  sceneItemId: number;
  sourceName: string;
  inputKind?: string;
  sceneItemEnabled: boolean;
}

export interface ObsConnectionState {
  status: ObsConnectionStatus;
  url: string;
  errorMessage?: string;
  obsVersion?: string;
  scenes: string[];
  sceneItems: ObsSceneItemInfo[];
  currentProgramScene?: string;
  currentPreviewScene?: string;
  isStreaming: boolean;
  isRecording: boolean;
  isVirtualCamActive: boolean;
  isReplayBufferActive: boolean;
}
