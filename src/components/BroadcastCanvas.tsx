import { useEffect, useRef, useState } from 'react';
import { MonitorPlay } from 'lucide-react';
import {
  ColorFilterSettings,
  FontScale,
  OverlayMode,
  OverlaySermonPoint,
  OverlayStyle,
  OverlayVersePayload,
  SceneSource,
  SourceLayout,
  TransitionType,
} from '../types/studio';

interface BroadcastCanvasProps {
  mode: OverlayMode;
  style: OverlayStyle;
  fontScale: FontScale;
  verse: OverlayVersePayload | null;
  sermonPoint: OverlaySermonPoint | null;
  backdropImage: string;
  sources?: SceneSource[];
  colorFilter?: ColorFilterSettings;
  transitionType?: TransitionType;
  transitionDurationMs?: number;
  safeMargins?: boolean;
  cameraStream?: MediaStream | null;
  screenStream?: MediaStream | null;
  isOverlayOnly?: boolean;
  showBackdropInOverlay?: boolean;
  label?: string;
}

function getLayoutClasses(layout: SourceLayout): string {
  switch (layout) {
    case 'pip-tr':
      return 'top-3 right-3 w-[30%] aspect-video rounded-lg overflow-hidden border border-white/25 shadow-xl';
    case 'pip-bl':
      return 'bottom-16 left-3 w-[30%] aspect-video rounded-lg overflow-hidden border border-white/25 shadow-xl';
    case 'banner':
      return 'top-3 inset-x-4 flex justify-center';
    default:
      return 'inset-0 w-full h-full';
  }
}

function VideoFeedLayer({
  stream,
  fallbackImage,
  filterStyle,
}: {
  stream: MediaStream | null;
  fallbackImage?: string;
  filterStyle: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (el) {
      el.srcObject = stream ?? null;
    }
  }, [stream]);

  if (stream) {
    return (
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        style={{ filter: filterStyle }}
        className="w-full h-full object-cover"
      />
    );
  }

  if (fallbackImage && !imgErr) {
    return (
      <img
        src={fallbackImage}
        alt="Scene camera fallback"
        referrerPolicy="no-referrer"
        onError={() => setImgErr(true)}
        style={{ filter: filterStyle }}
        className="w-full h-full object-cover"
      />
    );
  }

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-900 via-[#101622] to-[#090B10] flex flex-col items-center justify-center gap-1.5">
      <MonitorPlay className="w-8 h-8 text-slate-600" />
      <span className="text-[10px] font-mono text-slate-500">NO LIVE FEED</span>
    </div>
  );
}

export function BroadcastCanvas({
  mode,
  style,
  fontScale,
  verse,
  sermonPoint,
  backdropImage,
  sources,
  colorFilter,
  transitionType = 'fade',
  transitionDurationMs = 300,
  safeMargins = false,
  cameraStream = null,
  screenStream = null,
  isOverlayOnly = false,
  showBackdropInOverlay = false,
  label,
}: BroadcastCanvasProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [backdropImage]);

  const isChroma = style === 'chroma-green';
  const showSceneBackground = !isOverlayOnly || showBackdropInOverlay;

  const filterCss = colorFilter
    ? `brightness(${colorFilter.brightness}%) contrast(${colorFilter.contrast}%) saturate(${colorFilter.saturate}%) sepia(${colorFilter.warmth}%)`
    : 'none';

  const surfaceStyles: Record<OverlayStyle, { box: string; text: string; ref: string; rule: string }> = {
    'sanctuary-dark': {
      box: 'bg-[#0C1018]/92 border border-white/15 shadow-2xl backdrop-blur-md',
      text: 'text-slate-100',
      ref: 'text-amber-400',
      rule: 'bg-amber-400/70',
    },
    'alabaster-light': {
      box: 'bg-[#F8F6F1]/95 border border-stone-300/80 shadow-2xl backdrop-blur-md',
      text: 'text-stone-900',
      ref: 'text-amber-800',
      rule: 'bg-amber-700/70',
    },
    'translucent-glass': {
      box: 'bg-slate-950/65 border border-white/20 shadow-2xl backdrop-blur-xl',
      text: 'text-white',
      ref: 'text-amber-300',
      rule: 'bg-white/40',
    },
    'chroma-green': {
      box: 'bg-[#0C1018]/94 border border-white/15 shadow-2xl',
      text: 'text-slate-100',
      ref: 'text-amber-400',
      rule: 'bg-amber-400/80',
    },
  };

  const activeSurface = surfaceStyles[style];

  const verseSizeClass =
    fontScale === 'compact'
      ? isOverlayOnly
        ? 'text-xl leading-relaxed'
        : 'text-xs leading-snug'
      : fontScale === 'large'
        ? isOverlayOnly
          ? 'text-3xl leading-relaxed'
          : 'text-base leading-snug'
        : isOverlayOnly
          ? 'text-2xl leading-relaxed'
          : 'text-sm leading-snug';

  const fullSlideTextSize =
    fontScale === 'compact'
      ? isOverlayOnly
        ? 'text-3xl leading-relaxed'
        : 'text-sm leading-relaxed'
      : fontScale === 'large'
        ? isOverlayOnly
          ? 'text-5xl leading-snug'
          : 'text-lg leading-relaxed'
        : isOverlayOnly
          ? 'text-4xl leading-relaxed'
          : 'text-base leading-relaxed';

  const rhemaSource = sources?.find((s) => s.kind === 'rhema-overlay');
  const rhemaLayerVisible = rhemaSource ? rhemaSource.visible : true;
  const nonRhemaSources = sources?.filter((s) => s.kind !== 'rhema-overlay' && s.visible) ?? [];

  const transitionCss =
    transitionType === 'cut'
      ? 'transition-none'
      : 'transition-all ease-out';

  return (
    <div
      style={{ transitionDuration: `${transitionType === 'cut' ? 0 : transitionDurationMs}ms` }}
      className={`relative w-full aspect-video overflow-hidden select-none ${transitionCss} ${
        isChroma && isOverlayOnly
          ? 'bg-[#00b140]'
          : isOverlayOnly && !showBackdropInOverlay
            ? 'bg-transparent'
            : 'bg-[#090C11]'
      }`}
    >
      {/* Layered OBS Sources */}
      {showSceneBackground && !isChroma && (
        <>
          {nonRhemaSources.length > 0 ? (
            nonRhemaSources.map((src, idx) => {
              const layoutClass = getLayoutClasses(src.layout);
              return (
                <div
                  key={src.id}
                  style={{ opacity: src.opacity / 100, zIndex: idx + 1 }}
                  className={`absolute ${layoutClass}`}
                >
                  {src.kind === 'image' && (
                    <VideoFeedLayer
                      stream={null}
                      fallbackImage={src.imageUrl || backdropImage}
                      filterStyle={filterCss}
                    />
                  )}
                  {src.kind === 'webcam' && (
                    <VideoFeedLayer
                      stream={cameraStream}
                      fallbackImage={backdropImage}
                      filterStyle={filterCss}
                    />
                  )}
                  {src.kind === 'screen' && (
                    <VideoFeedLayer
                      stream={screenStream}
                      fallbackImage={src.imageUrl}
                      filterStyle={filterCss}
                    />
                  )}
                  {src.kind === 'color' && (
                    <div
                      style={{ backgroundColor: src.colorValue || '#1e293b' }}
                      className="w-full h-full"
                    />
                  )}
                  {src.kind === 'text' && (
                    <div
                      className={
                        src.layout === 'banner'
                          ? 'px-4 py-1.5 rounded bg-black/70 border border-white/15 backdrop-blur-sm'
                          : 'w-full h-full flex items-center justify-center p-6'
                      }
                    >
                      <span
                        style={{ color: src.textColor || '#F8FAFC' }}
                        className={`font-display font-semibold tracking-wider text-center ${
                          isOverlayOnly ? 'text-2xl' : 'text-xs'
                        }`}
                      >
                        {src.textContent || src.name}
                      </span>
                    </div>
                  )}
                  {src.kind === 'browser' && src.browserUrl && (
                    <iframe
                      src={src.browserUrl}
                      title={src.name}
                      sandbox="allow-scripts allow-same-origin"
                      className="w-full h-full border-0 pointer-events-none bg-transparent"
                    />
                  )}
                </div>
              );
            })
          ) : (
            <>
              {cameraStream || screenStream ? (
                <VideoFeedLayer
                  stream={cameraStream ?? screenStream}
                  fallbackImage={backdropImage}
                  filterStyle={filterCss}
                />
              ) : !imageError && backdropImage ? (
                <img
                  src={backdropImage}
                  alt="Broadcast scene backdrop"
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  style={{ filter: filterCss }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-[#101622] to-[#090B10] flex items-center justify-center">
                  <MonitorPlay className="w-10 h-10 text-slate-700" />
                </div>
              )}
            </>
          )}

          {/* Contrast Scrim */}
          <div className="absolute inset-0 z-[15] bg-gradient-to-t from-black/70 via-black/15 to-black/20 pointer-events-none" />
        </>
      )}

      {/* OBS Broadcast Safe Margin Guides */}
      {safeMargins && !isOverlayOnly && (
        <div className="absolute inset-0 z-20 pointer-events-none">
          <div className="absolute inset-[3.5%] border border-dashed border-amber-400/45" />
          <div className="absolute inset-[7.5%] border border-dotted border-sky-400/40" />
        </div>
      )}

      {/* Monitor Label */}
      {label && !isOverlayOnly && (
        <div className="absolute top-3 left-3 z-30 px-2.5 py-1 rounded bg-black/75 border border-white/15 text-[11px] font-mono tracking-wide text-slate-200">
          {label}
        </div>
      )}

      {/* Rhema AI Scripture / Sermon Overlay Layer */}
      {rhemaLayerVisible && mode === 'full-scripture' && verse && (
        <div
          className={`absolute inset-0 z-20 flex flex-col items-center justify-center ${
            isOverlayOnly ? 'p-16' : 'p-6'
          }`}
        >
          {!isOverlayOnly && (
            <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" />
          )}
          <div
            className={`relative z-10 w-full max-w-4xl rounded-lg ${activeSurface.box} ${
              isOverlayOnly ? 'px-12 py-10' : 'px-6 py-5'
            } transition-all duration-200`}
          >
            {verse.themeLabel && (
              <p
                className={`font-sans uppercase tracking-[0.16em] ${activeSurface.ref} ${
                  isOverlayOnly ? 'text-xs mb-4' : 'text-[10px] mb-2'
                }`}
              >
                {verse.themeLabel}
              </p>
            )}
            <p className={`font-scripture ${activeSurface.text} ${fullSlideTextSize}`}>
              “{verse.text}”
            </p>
            <div
              className={`flex items-center justify-between border-t border-current/10 ${
                isOverlayOnly ? 'mt-7 pt-5' : 'mt-3 pt-2.5'
              }`}
            >
              <span
                className={`font-display font-semibold tracking-tight ${activeSurface.ref} ${
                  isOverlayOnly ? 'text-xl' : 'text-xs'
                }`}
              >
                {verse.reference}
              </span>
              <span
                className={`font-mono opacity-75 ${activeSurface.text} ${
                  isOverlayOnly ? 'text-sm' : 'text-[10px]'
                }`}
              >
                {verse.translation}
              </span>
            </div>
          </div>
        </div>
      )}

      {rhemaLayerVisible && mode === 'lower-third' && verse && (
        <div
          className={`absolute inset-x-0 bottom-0 z-20 ${
            isOverlayOnly ? 'px-14 pb-10' : 'px-4 pb-3.5'
          }`}
        >
          <div
            className={`w-full rounded-lg ${activeSurface.box} ${
              isOverlayOnly ? 'px-8 py-5' : 'px-4 py-2.5'
            } transition-all duration-200`}
          >
            <div className="flex items-center justify-between gap-4 mb-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`inline-block w-5 h-[2px] shrink-0 ${activeSurface.rule}`} />
                <span
                  className={`font-display font-semibold truncate ${activeSurface.ref} ${
                    isOverlayOnly ? 'text-lg' : 'text-xs'
                  }`}
                >
                  {verse.reference}
                </span>
                {verse.themeLabel && (
                  <>
                    <span className={`opacity-40 ${activeSurface.text}`}>·</span>
                    <span
                      className={`truncate opacity-80 ${activeSurface.text} ${
                        isOverlayOnly ? 'text-sm' : 'text-[11px]'
                      }`}
                    >
                      {verse.themeLabel}
                    </span>
                  </>
                )}
              </div>
              <span
                className={`font-mono shrink-0 opacity-75 ${activeSurface.text} ${
                  isOverlayOnly ? 'text-sm' : 'text-[10px]'
                }`}
              >
                {verse.translation}
              </span>
            </div>
            <p
              className={`font-scripture ${activeSurface.text} ${verseSizeClass} ${
                isOverlayOnly ? 'line-clamp-3' : 'line-clamp-2'
              }`}
            >
              {verse.text}
            </p>
          </div>
        </div>
      )}

      {rhemaLayerVisible && mode === 'sermon-point' && sermonPoint && (
        <div
          className={`absolute inset-x-0 bottom-0 z-20 ${
            isOverlayOnly ? 'px-14 pb-12' : 'px-4 pb-4'
          }`}
        >
          <div
            className={`inline-block max-w-3xl rounded-lg ${activeSurface.box} ${
              isOverlayOnly ? 'px-8 py-5' : 'px-4 py-3'
            } transition-all duration-200`}
          >
            <div className="flex items-center gap-2.5 mb-1">
              <span className={`inline-block w-5 h-[2px] ${activeSurface.rule}`} />
              <span
                className={`font-sans uppercase tracking-[0.14em] ${activeSurface.ref} ${
                  isOverlayOnly ? 'text-xs' : 'text-[10px]'
                }`}
              >
                {sermonPoint.subtitle}
              </span>
            </div>
            <h4
              className={`font-display font-semibold ${activeSurface.text} ${
                isOverlayOnly ? 'text-3xl' : 'text-sm'
              }`}
            >
              {sermonPoint.title}
            </h4>
          </div>
        </div>
      )}
    </div>
  );
}
