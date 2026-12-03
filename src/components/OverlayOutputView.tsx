import { useEffect, useState } from 'react';
import { BroadcastCanvas } from './BroadcastCanvas';
import { OverlayBroadcastState } from '../types/studio';

const INITIAL_OVERLAY_FALLBACK: OverlayBroadcastState = {
  updatedAt: 0,
  mode: 'lower-third',
  style: 'sanctuary-dark',
  fontScale: 'standard',
  verse: {
    reference: 'John 1:1-5',
    translation: 'WEB',
    text: 'In the beginning was the Word, and the Word was with God, and the Word was God.',
    themeLabel: 'The Eternal Word',
  },
  sermonPoint: null,
  activeSceneId: 'scene-sanctuary',
  activeSceneName: 'Sanctuary Main Cam',
  backdropImage: '/src/assets/images/sanctuary_stage_backdrop_1796306107320.jpg',
  showBackdropInOverlay: false,
};

export function OverlayOutputView() {
  const [state, setState] = useState<OverlayBroadcastState>(INITIAL_OVERLAY_FALLBACK);

  useEffect(() => {
    fetch('/api/overlay/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setState(data as OverlayBroadcastState);
      })
      .catch(() => {});

    const evtSource = new EventSource('/api/overlay/stream');
    evtSource.onmessage = (event) => {
      try {
        const next = JSON.parse(event.data) as OverlayBroadcastState;
        setState(next);
      } catch {
        // Ignore malformed event payloads
      }
    };

    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel('rhemaobs-overlay');
      channel.onmessage = (event) => {
        if (event.data) {
          setState(event.data as OverlayBroadcastState);
        }
      };
    }

    return () => {
      evtSource.close();
      channel?.close();
    };
  }, []);

  return (
    <main
      className={`w-screen h-screen overflow-hidden flex items-center justify-center ${
        state.style === 'chroma-green'
          ? 'bg-[#00b140]'
          : state.showBackdropInOverlay
            ? 'bg-black'
            : 'bg-transparent'
      }`}
    >
      <div className="w-full h-full max-w-[177.78vh] max-h-[56.25vw] flex items-center justify-center">
        <BroadcastCanvas
          mode={state.mode}
          style={state.style}
          fontScale={state.fontScale}
          verse={state.verse}
          sermonPoint={state.sermonPoint}
          backdropImage={state.backdropImage}
          sources={state.sources}
          colorFilter={state.colorFilter}
          transitionType={state.transition?.type}
          transitionDurationMs={state.transition?.durationMs}
          showBackdropInOverlay={state.showBackdropInOverlay}
          isOverlayOnly
        />
      </div>
    </main>
  );
}
