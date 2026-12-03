import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Music, Upload, Volume2, VolumeX } from 'lucide-react';
import { FlStudioRackState } from '../types/studio';

interface FlStudioAudioMixerProps {
  audioState: FlStudioRackState;
  onChange: (next: FlStudioRackState) => void;
  availableAudioInputs: MediaDeviceInfo[];
  selectedMicId: string;
  onSelectMicId: (deviceId: string) => void;
}

const PAD_KEYS: Record<string, number[]> = {
  C: [130.81, 196.0, 261.63, 329.63],
  G: [98.0, 146.83, 196.0, 246.94],
  D: [146.83, 220.0, 293.66, 369.99],
  F: [174.61, 261.63, 349.23, 440.0],
};

function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

function createReverbImpulse(ctx: AudioContext, seconds = 2.2, decay = 2.4): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
  }
  return impulse;
}

export function FlStudioAudioMixer({
  audioState,
  onChange,
  availableAudioInputs,
  selectedMicId,
  onSelectMicId,
}: FlStudioAudioMixerProps) {
  const [micActive, setMicActive] = useState(false);
  const [padActive, setPadActive] = useState(false);
  const [padKey, setPadKey] = useState<'C' | 'G' | 'D' | 'F'>('C');
  const [stemFileName, setStemFileName] = useState<string | null>(null);
  const [stemPlaying, setStemPlaying] = useState(false);
  const [peakDb, setPeakDb] = useState<number>(-60);
  const [audioError, setAudioError] = useState<string | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const micGainRef = useRef<GainNode | null>(null);
  const padGainRef = useRef<GainNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const lowEqRef = useRef<BiquadFilterNode | null>(null);
  const midEqRef = useRef<BiquadFilterNode | null>(null);
  const highEqRef = useRef<BiquadFilterNode | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const dryGainRef = useRef<GainNode | null>(null);
  const wetGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const micStreamRef = useRef<MediaStream | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const padOscsRef = useRef<OscillatorNode[]>([]);
  const stemAudioRef = useRef<HTMLAudioElement | null>(null);
  const stemSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const meterRafRef = useRef<number | null>(null);

  function ensureAudioGraph(): AudioContext {
    if (ctxRef.current) {
      if (ctxRef.current.state === 'suspended') {
        ctxRef.current.resume().catch(() => {});
      }
      return ctxRef.current;
    }

    const ctx = new AudioContext({ sampleRate: 48000 });
    ctxRef.current = ctx;

    const micGain = ctx.createGain();
    const padGain = ctx.createGain();
    const busInput = ctx.createGain();

    const lowEq = ctx.createBiquadFilter();
    lowEq.type = 'lowshelf';
    lowEq.frequency.value = 110;

    const midEq = ctx.createBiquadFilter();
    midEq.type = 'peaking';
    midEq.frequency.value = 1200;
    midEq.Q.value = 1.0;

    const highEq = ctx.createBiquadFilter();
    highEq.type = 'highshelf';
    highEq.frequency.value = 6000;

    const convolver = ctx.createConvolver();
    convolver.buffer = createReverbImpulse(ctx);

    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();

    const compressor = ctx.createDynamicsCompressor();
    compressor.knee.value = 12;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.2;

    const masterGain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;

    micGain.connect(busInput);
    padGain.connect(busInput);

    busInput.connect(lowEq);
    lowEq.connect(midEq);
    midEq.connect(highEq);

    highEq.connect(dryGain);
    highEq.connect(convolver);
    convolver.connect(wetGain);

    dryGain.connect(compressor);
    wetGain.connect(compressor);

    compressor.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    micGainRef.current = micGain;
    padGainRef.current = padGain;
    lowEqRef.current = lowEq;
    midEqRef.current = midEq;
    highEqRef.current = highEq;
    dryGainRef.current = dryGain;
    wetGainRef.current = wetGain;
    compressorRef.current = compressor;
    masterGainRef.current = masterGain;
    analyserRef.current = analyser;

    const buffer = new Float32Array(analyser.fftSize);
    const tick = () => {
      if (analyserRef.current) {
        analyserRef.current.getFloatTimeDomainData(buffer);
        let peak = 0;
        for (let i = 0; i < buffer.length; i++) {
          const v = Math.abs(buffer[i]);
          if (v > peak) peak = v;
        }
        const db = peak > 0.0001 ? Math.max(-60, Math.min(0, 20 * Math.log10(peak))) : -60;
        setPeakDb(Math.round(db));
      }
      meterRafRef.current = requestAnimationFrame(tick);
    };
    meterRafRef.current = requestAnimationFrame(tick);

    return ctx;
  }

  // Sync DSP nodes whenever FL Studio rack parameters change
  useEffect(() => {
    if (!ctxRef.current) return;
    if (micGainRef.current) {
      micGainRef.current.gain.value = dbToLinear(audioState.micGainDb);
    }
    if (padGainRef.current) {
      padGainRef.current.gain.value = dbToLinear(audioState.padGainDb) * 0.25;
    }
    if (masterGainRef.current) {
      masterGainRef.current.gain.value = audioState.muted ? 0 : dbToLinear(audioState.masterGainDb);
    }
    if (lowEqRef.current) lowEqRef.current.gain.value = audioState.eqLowDb;
    if (midEqRef.current) midEqRef.current.gain.value = audioState.eqMidDb;
    if (highEqRef.current) highEqRef.current.gain.value = audioState.eqHighDb;

    if (dryGainRef.current && wetGainRef.current) {
      const wet = audioState.reverbMix / 100;
      wetGainRef.current.gain.value = wet;
      dryGainRef.current.gain.value = 1 - wet * 0.45;
    }
    if (compressorRef.current) {
      compressorRef.current.threshold.value = audioState.limiterEnabled
        ? audioState.limiterThresholdDb
        : 0;
      compressorRef.current.ratio.value = audioState.limiterEnabled ? 8 : 1;
    }
  }, [audioState]);

  useEffect(() => {
    return () => {
      if (meterRafRef.current) cancelAnimationFrame(meterRafRef.current);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      padOscsRef.current.forEach((o) => {
        try {
          o.stop();
        } catch {
          // ignore
        }
      });
      ctxRef.current?.close().catch(() => {});
    };
  }, []);

  async function toggleMicInput() {
    if (micActive) {
      micSourceRef.current?.disconnect();
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setMicActive(false);
      return;
    }
    try {
      setAudioError(null);
      const ctx = ensureAudioGraph();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: selectedMicId && selectedMicId !== 'default' ? { exact: selectedMicId } : undefined,
          noiseSuppression: audioState.noiseGateEnabled,
          echoCancellation: true,
          autoGainControl: false,
        },
      });
      micStreamRef.current = stream;
      const src = ctx.createMediaStreamSource(stream);
      micSourceRef.current = src;
      if (micGainRef.current) {
        src.connect(micGainRef.current);
      }
      setMicActive(true);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Could not open audio input device.');
    }
  }

  function stopPadOscillators() {
    padOscsRef.current.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // ignore
      }
    });
    padOscsRef.current = [];
  }

  function startPadInKey(key: 'C' | 'G' | 'D' | 'F') {
    stopPadOscillators();
    const ctx = ensureAudioGraph();
    const freqs = PAD_KEYS[key];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 650;
    if (padGainRef.current) {
      filter.connect(padGainRef.current);
    }

    const oscs: OscillatorNode[] = freqs.map((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = idx % 2 === 0 ? -6 : 6;
      osc.connect(filter);
      osc.start();
      return osc;
    });
    padOscsRef.current = oscs;
  }

  function toggleWorshipPad() {
    if (padActive) {
      stopPadOscillators();
      setPadActive(false);
    } else {
      startPadInKey(padKey);
      setPadActive(true);
    }
  }

  function handleSelectStemFile(file: File | undefined) {
    if (!file) return;
    const ctx = ensureAudioGraph();
    const url = URL.createObjectURL(file);
    if (!stemAudioRef.current) {
      const audioEl = new Audio();
      audioEl.loop = true;
      stemAudioRef.current = audioEl;
      const src = ctx.createMediaElementSource(audioEl);
      stemSourceRef.current = src;
      if (padGainRef.current) {
        src.connect(padGainRef.current);
      }
    }
    stemAudioRef.current.src = url;
    stemAudioRef.current.play().catch(() => {});
    setStemFileName(file.name);
    setStemPlaying(true);
  }

  function toggleStemPlayback() {
    const el = stemAudioRef.current;
    if (!el) return;
    if (stemPlaying) {
      el.pause();
      setStemPlaying(false);
    } else {
      ensureAudioGraph();
      el.play().catch(() => {});
      setStemPlaying(true);
    }
  }

  const meterPercent = Math.max(0, Math.min(100, ((peakDb + 60) / 60) * 100));

  return (
    <div className="space-y-4">
      {/* FL Studio ASIO Header & Driver Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div>
          <h4 className="font-display font-semibold text-sm text-slate-100">
            FL Studio Audio Engine & Fruity FX Rack
          </h4>
          <p className="text-[11px] text-slate-400">
            Routes FL Studio ASIO / microphone and worship pads through live Parametric EQ, Limiter, and Reverb to OBS Master.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={audioState.asioDriver}
            onChange={(e) =>
              onChange({
                ...audioState,
                asioDriver: e.target.value as FlStudioRackState['asioDriver'],
              })
            }
            aria-label="FL Studio Audio Driver"
            className="px-2.5 py-1.5 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-amber-300"
          >
            <option value="FL Studio ASIO">FL Studio ASIO</option>
            <option value="ASIO4ALL v2">ASIO4ALL v2</option>
            <option value="WASAPI Shared">WASAPI Shared</option>
            <option value="CoreAudio Loopback">CoreAudio Loopback</option>
          </select>

          <select
            value={audioState.bufferSamples}
            onChange={(e) =>
              onChange({
                ...audioState,
                bufferSamples: Number(e.target.value) as FlStudioRackState['bufferSamples'],
              })
            }
            aria-label="ASIO Buffer Size"
            className="px-2 py-1.5 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-300 tabular-nums"
          >
            <option value={64}>64 smp</option>
            <option value={128}>128 smp</option>
            <option value={256}>256 smp</option>
            <option value={512}>512 smp</option>
            <option value={1024}>1024 smp</option>
          </select>
        </div>
      </div>

      {audioError && (
        <div className="px-3 py-2 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200">
          {audioError}
        </div>
      )}

      {/* Master Peak Meter + Mute */}
      <div className="p-3 rounded-lg bg-[#0B0E14] border border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-slate-300">FL Studio Master Bus → OBS</span>
          <div className="flex items-center gap-3">
            <span className="font-mono text-amber-400 tabular-nums">{peakDb} dBFS</span>
            <button
              type="button"
              onClick={() => onChange({ ...audioState, muted: !audioState.muted })}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors ${
                audioState.muted
                  ? 'bg-red-600/20 border-red-500/60 text-red-200'
                  : 'bg-[#121721] border-slate-700 text-slate-200'
              }`}
            >
              {audioState.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
              {audioState.muted ? 'Muted' : 'Active'}
            </button>
          </div>
        </div>
        <div className="h-2.5 w-full rounded bg-slate-900 overflow-hidden border border-slate-800">
          <div
            style={{ width: `${meterPercent}%` }}
            className={`h-full transition-all duration-75 ${
              peakDb > -3
                ? 'bg-red-500'
                : peakDb > -12
                  ? 'bg-amber-400'
                  : 'bg-emerald-500'
            }`}
          />
        </div>
      </div>

      {/* 3 FL Studio Mixer Inserts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Insert 1: FL Studio ASIO / Mic Input */}
        <div className="p-3 rounded-lg bg-[#0D1119] border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Insert 1 · FL ASIO / Mic</span>
            <span className="font-mono text-[11px] text-amber-400 tabular-nums">
              {audioState.micGainDb > 0 ? `+${audioState.micGainDb}` : audioState.micGainDb} dB
            </span>
          </div>

          <select
            value={selectedMicId}
            onChange={(e) => onSelectMicId(e.target.value)}
            aria-label="Select Audio Input Device"
            className="w-full px-2 py-1.5 text-[11px] bg-[#0B0E14] border border-slate-800 rounded text-slate-300"
          >
            <option value="default">Default FL Studio ASIO / Mic</option>
            {availableAudioInputs.map((dev) => (
              <option key={dev.deviceId} value={dev.deviceId}>
                {dev.label || `Audio Input (${dev.deviceId.slice(0, 6)})`}
              </option>
            ))}
          </select>

          <input
            type="range"
            min={-36}
            max={12}
            step={1}
            value={audioState.micGainDb}
            onChange={(e) => onChange({ ...audioState, micGainDb: Number(e.target.value) })}
            className="w-full accent-amber-500"
          />

          <button
            type="button"
            onClick={toggleMicInput}
            className={`w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded border transition-colors ${
              micActive
                ? 'bg-red-600/20 border-red-500/60 text-red-200'
                : 'bg-[#0B0E14] border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
          >
            {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {micActive ? 'Disconnect Input' : 'Arm Input Bus'}
          </button>
        </div>

        {/* Insert 2: Worship Pad / FL Stem Player */}
        <div className="p-3 rounded-lg bg-[#0D1119] border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Insert 2 · Pad / Stem</span>
            <span className="font-mono text-[11px] text-amber-400 tabular-nums">
              {audioState.padGainDb > 0 ? `+${audioState.padGainDb}` : audioState.padGainDb} dB
            </span>
          </div>

          <div className="flex items-center gap-1">
            {(['C', 'G', 'D', 'F'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setPadKey(k);
                  if (padActive) startPadInKey(k);
                }}
                className={`flex-1 py-1 text-[11px] font-mono rounded border ${
                  padKey === k
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                    : 'bg-[#0B0E14] border-slate-800 text-slate-400'
                }`}
              >
                {k}
              </button>
            ))}
          </div>

          <input
            type="range"
            min={-36}
            max={6}
            step={1}
            value={audioState.padGainDb}
            onChange={(e) => onChange({ ...audioState, padGainDb: Number(e.target.value) })}
            className="w-full accent-amber-500"
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleWorshipPad}
              className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded border ${
                padActive
                  ? 'bg-amber-600 border-amber-500 text-white'
                  : 'bg-[#0B0E14] border-slate-700 text-slate-200'
              }`}
            >
              <Music className="w-3 h-3" />
              {padActive ? 'Stop Pad' : 'Play Pad'}
            </button>

            <label className="px-2.5 py-1.5 text-[11px] font-medium rounded border border-slate-700 bg-[#0B0E14] text-slate-300 hover:border-slate-500 cursor-pointer inline-flex items-center gap-1">
              <Upload className="w-3 h-3" />
              Stem
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => handleSelectStemFile(e.target.files?.[0])}
              />
            </label>
          </div>
          {stemFileName && (
            <button
              type="button"
              onClick={toggleStemPlayback}
              className="w-full text-[10px] font-mono text-amber-300 truncate text-left hover:underline"
            >
              {stemPlaying ? 'Playing: ' : 'Paused: '}
              {stemFileName}
            </button>
          )}
        </div>

        {/* Master Insert: Fruity FX Rack */}
        <div className="p-3 rounded-lg bg-[#0D1119] border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Master · Fruity FX</span>
            <span className="font-mono text-[11px] text-amber-400 tabular-nums">
              {audioState.masterGainDb > 0 ? `+${audioState.masterGainDb}` : audioState.masterGainDb} dB
            </span>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 w-16">EQ Low</span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={audioState.eqLowDb}
                onChange={(e) => onChange({ ...audioState, eqLowDb: Number(e.target.value) })}
                className="flex-1 accent-amber-500"
              />
              <span className="font-mono text-slate-300 w-8 text-right tabular-nums">
                {audioState.eqLowDb}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 w-16">EQ Mid</span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={audioState.eqMidDb}
                onChange={(e) => onChange({ ...audioState, eqMidDb: Number(e.target.value) })}
                className="flex-1 accent-amber-500"
              />
              <span className="font-mono text-slate-300 w-8 text-right tabular-nums">
                {audioState.eqMidDb}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 w-16">EQ High</span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={audioState.eqHighDb}
                onChange={(e) => onChange({ ...audioState, eqHighDb: Number(e.target.value) })}
                className="flex-1 accent-amber-500"
              />
              <span className="font-mono text-slate-300 w-8 text-right tabular-nums">
                {audioState.eqHighDb}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 w-16">Reverb 2</span>
              <input
                type="range"
                min={0}
                max={100}
                step={2}
                value={audioState.reverbMix}
                onChange={(e) => onChange({ ...audioState, reverbMix: Number(e.target.value) })}
                className="flex-1 accent-amber-500"
              />
              <span className="font-mono text-slate-300 w-8 text-right tabular-nums">
                {audioState.reverbMix}%
              </span>
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                onChange({ ...audioState, limiterEnabled: !audioState.limiterEnabled })
              }
              className={`flex-1 py-1 text-[11px] font-medium rounded border ${
                audioState.limiterEnabled
                  ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300'
                  : 'bg-[#0B0E14] border-slate-800 text-slate-400'
              }`}
            >
              Fruity Limiter {audioState.limiterEnabled ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({ ...audioState, noiseGateEnabled: !audioState.noiseGateEnabled })
              }
              className={`flex-1 py-1 text-[11px] font-medium rounded border ${
                audioState.noiseGateEnabled
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                  : 'bg-[#0B0E14] border-slate-800 text-slate-400'
              }`}
            >
              Noise Gate {audioState.noiseGateEnabled ? 'On' : 'Off'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
