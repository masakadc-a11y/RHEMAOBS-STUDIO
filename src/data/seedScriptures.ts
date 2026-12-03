import {
  CueItem,
  ObsSettings,
  PluginSettings,
  SceneSource,
  ScripturePassage,
  StudioScene,
} from '../types/studio';

export const DEFAULT_SCENES: StudioScene[] = [
  {
    id: 'scene-sanctuary',
    name: 'Sanctuary Main Stage',
    sourceType: 'backdrop',
    backdropImage: '/src/assets/images/sanctuary_stage_backdrop_1796306107320.jpg',
    defaultOverlayMode: 'lower-third',
    obsSceneName: 'Sanctuary Main Cam',
  },
  {
    id: 'scene-scripture',
    name: 'Scripture Slate Backdrop',
    sourceType: 'backdrop',
    backdropImage: '/src/assets/images/scripture_ambient_backdrop_1796306106874.jpg',
    defaultOverlayMode: 'full-scripture',
    obsSceneName: 'Full Scripture Slide',
  },
  {
    id: 'scene-worship',
    name: 'Worship Candlelight Bokeh',
    sourceType: 'backdrop',
    backdropImage: '/src/assets/images/worship_warm_bokeh_1796306108698.jpg',
    defaultOverlayMode: 'lower-third',
    obsSceneName: 'Worship Wide',
  },
  {
    id: 'scene-camera',
    name: 'Live Camera Feed',
    sourceType: 'webcam',
    backdropImage: '/src/assets/images/sanctuary_stage_backdrop_1796306107320.jpg',
    defaultOverlayMode: 'lower-third',
    obsSceneName: 'Pulpit Camera',
  },
];

export const DEFAULT_SCENE_SOURCES: Record<string, SceneSource[]> = {
  'scene-sanctuary': [
    {
      id: 'src-sanctuary-bg',
      name: 'Sanctuary Stage Camera / Backdrop',
      kind: 'image',
      visible: true,
      locked: false,
      opacity: 100,
      layout: 'full',
      imageUrl: '/src/assets/images/sanctuary_stage_backdrop_1796306107320.jpg',
    },
    {
      id: 'src-sanctuary-bug',
      name: 'Service Title Text (GDI+)',
      kind: 'text',
      visible: false,
      locked: false,
      opacity: 90,
      layout: 'banner',
      textContent: 'SUNDAY WORSHIP SERVICE · LIVE',
      textColor: '#FCD34D',
    },
    {
      id: 'src-sanctuary-fl',
      name: 'FL Studio ASIO Master Bus',
      kind: 'audio-fl-studio',
      visible: true,
      locked: false,
      opacity: 100,
      layout: 'full',
    },
    {
      id: 'src-sanctuary-rhema',
      name: 'Rhema AI Scripture Layer',
      kind: 'rhema-overlay',
      visible: true,
      locked: true,
      opacity: 100,
      layout: 'full',
    },
  ],
  'scene-scripture': [
    {
      id: 'src-slate-bg',
      name: 'Slate Light Backdrop',
      kind: 'image',
      visible: true,
      locked: false,
      opacity: 100,
      layout: 'full',
      imageUrl: '/src/assets/images/scripture_ambient_backdrop_1796306106874.jpg',
    },
    {
      id: 'src-slate-rhema',
      name: 'Rhema AI Scripture Layer',
      kind: 'rhema-overlay',
      visible: true,
      locked: true,
      opacity: 100,
      layout: 'full',
    },
  ],
  'scene-worship': [
    {
      id: 'src-worship-bg',
      name: 'Candlelight Bokeh Backdrop',
      kind: 'image',
      visible: true,
      locked: false,
      opacity: 100,
      layout: 'full',
      imageUrl: '/src/assets/images/worship_warm_bokeh_1796306108698.jpg',
    },
    {
      id: 'src-worship-fl',
      name: 'FL Studio ASIO Master Bus',
      kind: 'audio-fl-studio',
      visible: true,
      locked: false,
      opacity: 100,
      layout: 'full',
    },
    {
      id: 'src-worship-rhema',
      name: 'Rhema AI Scripture Layer',
      kind: 'rhema-overlay',
      visible: true,
      locked: true,
      opacity: 100,
      layout: 'full',
    },
  ],
  'scene-camera': [
    {
      id: 'src-cam-feed',
      name: 'Pulpit Video Capture Device',
      kind: 'webcam',
      visible: true,
      locked: false,
      opacity: 100,
      layout: 'full',
    },
    {
      id: 'src-cam-rhema',
      name: 'Rhema AI Scripture Layer',
      kind: 'rhema-overlay',
      visible: true,
      locked: true,
      opacity: 100,
      layout: 'full',
    },
  ],
};

export const DEFAULT_PLUGIN_SETTINGS: PluginSettings = {
  autoHideSeconds: 0,
  autoCueDetectedVerse: false,
  safeMargins: false,
  colorFilter: {
    brightness: 100,
    contrast: 100,
    saturate: 100,
    warmth: 0,
  },
  audio: {
    asioDriver: 'FL Studio ASIO',
    bufferSamples: 256,
    masterGainDb: 0,
    micGainDb: 0,
    padGainDb: -12,
    muted: false,
    eqLowDb: 0,
    eqMidDb: 1,
    eqHighDb: 2,
    limiterEnabled: true,
    limiterThresholdDb: -6,
    reverbMix: 18,
    noiseGateEnabled: true,
  },
  transition: {
    type: 'fade',
    durationMs: 300,
  },
};

export const DEFAULT_OBS_SETTINGS: ObsSettings = {
  general: {
    studioMode: true,
    confirmStreamStop: true,
    autoReconnectObs: false,
    showSafeMargins: false,
    showMonitorLabels: true,
  },
  stream: {
    service: 'YouTube - RTMPS',
    serverUrl: 'rtmps://a.rtmp.youtube.com/live2',
    streamKey: '',
  },
  output: {
    mode: 'Advanced',
    encoder: 'Hardware (NVENC H.264)',
    videoBitrateKbps: 6000,
    audioBitrateKbps: 192,
    rateControl: 'CBR',
    keyframeIntervalSec: 2,
    recordingFormat: 'mkv',
    recordingPath: '~/Videos/RhemaOBS',
    replayBufferSec: 20,
  },
  audio: {
    engine: 'FL Studio ASIO',
    asioBufferSamples: 256,
    flMasterBus: 'FL Studio Master (Insert 1-2)',
    sampleRate: '48 kHz',
    channels: 'Stereo',
    micDeviceId: 'default',
    monitoringDevice: 'FL Studio ASIO Out',
    noiseSuppression: true,
    compressor: true,
    gainDb: 0,
  },
  video: {
    baseResolution: '1920x1080',
    outputResolution: '1920x1080',
    downscaleFilter: 'Lanczos (36 samples)',
    fps: '60',
  },
  hotkeys: {
    transition: 'F9',
    clearOverlay: 'Escape',
    nextCue: 'ArrowRight',
    prevCue: 'ArrowLeft',
    toggleStream: 'F10',
    toggleRecord: 'F11',
  },
  advanced: {
    colorFormat: 'NV12',
    colorSpace: 'Rec. 709',
    colorRange: 'Limited',
    streamDelaySec: 0,
    dynamicBitrate: true,
    lowLatencyNetwork: false,
  },
};

export const CURATED_PASSAGES: ScripturePassage[] = [
  {
    reference: 'John 1:1-5',
    book: 'John',
    chapter: 1,
    translation: 'WEB',
    themeLabel: 'The Eternal Word',
    summary: 'John introduces Jesus Christ as the eternal Logos who brings light into darkness.',
    verses: [
      {
        number: 1,
        text: 'In the beginning was the Word, and the Word was with God, and the Word was God.',
      },
      {
        number: 2,
        text: 'The same was in the beginning with God.',
      },
      {
        number: 3,
        text: 'All things were made through him. Without him, nothing was made that has been made.',
      },
      {
        number: 4,
        text: 'In him was life, and the life was the light of men.',
      },
      {
        number: 5,
        text: "The light shines in the darkness, and the darkness hasn't overcome it.",
      },
    ],
  },
  {
    reference: 'Psalm 23:1-4',
    book: 'Psalms',
    chapter: 23,
    translation: 'KJV',
    themeLabel: 'The Lord Is My Shepherd',
    summary: 'David expresses unshakeable confidence in God’s guidance, provision, and presence.',
    verses: [
      { number: 1, text: 'The LORD is my shepherd; I shall not want.' },
      {
        number: 2,
        text: 'He maketh me to lie down in green pastures: he leadeth me beside the still waters.',
      },
      {
        number: 3,
        text: 'He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.',
      },
      {
        number: 4,
        text: 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.',
      },
    ],
  },
  {
    reference: 'Romans 8:28-31',
    book: 'Romans',
    chapter: 8,
    translation: 'WEB',
    themeLabel: 'More Than Conquerors',
    summary: 'Paul assures believers that God weaves every circumstance toward redemptive purpose.',
    verses: [
      {
        number: 28,
        text: 'We know that all things work together for good for those who love God, for those who are called according to his purpose.',
      },
      {
        number: 29,
        text: 'For whom he foreknew, he also predestined to be conformed to the image of his Son, that he might be the firstborn among many brothers.',
      },
      {
        number: 30,
        text: 'Whom he predestined, those he also called. Whom he called, those he also justified. Whom he justified, those he also glorified.',
      },
      {
        number: 31,
        text: 'What then shall we say about these things? If God is for us, who can be against us?',
      },
    ],
  },
  {
    reference: 'Philippians 4:6-8',
    book: 'Philippians',
    chapter: 4,
    translation: 'KJV',
    themeLabel: 'The Peace of God',
    summary: 'An invitation to trade anxiety for prayerful thanksgiving and guarded peace.',
    verses: [
      {
        number: 6,
        text: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.',
      },
      {
        number: 7,
        text: 'And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.',
      },
      {
        number: 8,
        text: 'Finally, brethren, whatsoever things are true, whatsoever things are honest, whatsoever things are just, whatsoever things are pure, whatsoever things are lovely, whatsoever things are of good report; if there be any virtue, and if there be any praise, think on these things.',
      },
    ],
  },
  {
    reference: 'Isaiah 40:28-31',
    book: 'Isaiah',
    chapter: 40,
    translation: 'KJV',
    themeLabel: 'Renewed Strength',
    summary: 'The Creator of the ends of the earth gives endurance to those who wait on Him.',
    verses: [
      {
        number: 28,
        text: 'Hast thou not known? hast thou not heard, that the everlasting God, the LORD, the Creator of the ends of the earth, fainteth not, neither is weary? there is no searching of his understanding.',
      },
      {
        number: 29,
        text: 'He giveth power to the faint; and to them that have no might he increaseth strength.',
      },
      {
        number: 30,
        text: 'Even the youths shall faint and be weary, and the young men shall utterly fall:',
      },
      {
        number: 31,
        text: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.',
      },
    ],
  },
  {
    reference: '2 Timothy 3:16-17',
    book: '2 Timothy',
    chapter: 3,
    translation: 'WEB',
    themeLabel: 'God-Breathed Scripture',
    summary: 'Every Scripture is God-breathed and equips believers for every good work.',
    verses: [
      {
        number: 16,
        text: 'Every Scripture is God-breathed and profitable for teaching, for reproof, for correction, and for instruction in righteousness,',
      },
      {
        number: 17,
        text: 'that each person who belongs to God may be complete, thoroughly equipped for every good work.',
      },
    ],
  },
];

export const INITIAL_SERVICE_CUE: CueItem[] = [
  {
    id: 'cue-welcome',
    type: 'sermon-point',
    title: 'Welcome & Call to Worship',
    subtitle: 'Sanctuary Main Stage · Lower Third',
    sermonPoint: {
      title: 'Welcome to Sunday Worship',
      subtitle: 'Opening Prayer & Scripture Reading',
    },
    sceneId: 'scene-sanctuary',
    overlayMode: 'sermon-point',
  },
  {
    id: 'cue-john-1',
    type: 'scripture',
    title: 'John 1:1-5',
    subtitle: 'WEB · The Eternal Word',
    verse: {
      reference: 'John 1:1-5',
      translation: 'WEB',
      text: 'In the beginning was the Word, and the Word was with God, and the Word was God. The light shines in the darkness, and the darkness hasn’t overcome it.',
      themeLabel: 'The Eternal Word',
    },
    sceneId: 'scene-sanctuary',
    overlayMode: 'lower-third',
  },
  {
    id: 'cue-psalm-23',
    type: 'scripture',
    title: 'Psalm 23:1-4',
    subtitle: 'KJV · The Lord Is My Shepherd',
    verse: {
      reference: 'Psalm 23:1-4',
      translation: 'KJV',
      text: 'The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters.',
      themeLabel: 'The Lord Is My Shepherd',
    },
    sceneId: 'scene-scripture',
    overlayMode: 'full-scripture',
  },
  {
    id: 'cue-romans-8',
    type: 'scripture',
    title: 'Romans 8:28-31',
    subtitle: 'WEB · More Than Conquerors',
    verse: {
      reference: 'Romans 8:28-31',
      translation: 'WEB',
      text: 'We know that all things work together for good for those who love God, for those who are called according to his purpose.',
      themeLabel: 'More Than Conquerors',
    },
    sceneId: 'scene-worship',
    overlayMode: 'lower-third',
  },
];

export const TRANSLATIONS = ['KJV', 'WEB', 'ESV', 'NIV', 'NLT', 'AMP'] as const;
