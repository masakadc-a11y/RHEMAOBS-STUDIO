import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ListPlus,
  Mic,
  MicOff,
  Play,
  Radio,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import { CURATED_PASSAGES, TRANSLATIONS } from '../data/seedScriptures';
import {
  BibleVerse,
  DetectedVerseCandidate,
  ExegesisResult,
  OverlayMode,
  OverlaySermonPoint,
  OverlayVersePayload,
  ScripturePassage,
} from '../types/studio';

interface RhemaBiblePanelProps {
  activeVerse: OverlayVersePayload | null;
  onCueVerse: (verse: OverlayVersePayload, mode?: OverlayMode) => void;
  onPushLiveVerse: (verse: OverlayVersePayload, mode?: OverlayMode) => void;
  onCueSermonPoint: (point: OverlaySermonPoint) => void;
  onPushLiveSermonPoint: (point: OverlaySermonPoint) => void;
  onAddToCue: (verse: OverlayVersePayload) => void;
}

type RhemaTab = 'reader' | 'listener' | 'exegesis';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function RhemaBiblePanel({
  activeVerse,
  onCueVerse,
  onPushLiveVerse,
  onCueSermonPoint,
  onPushLiveSermonPoint,
  onAddToCue,
}: RhemaBiblePanelProps) {
  const [tab, setTab] = useState<RhemaTab>('reader');
  const [query, setQuery] = useState('');
  const [translation, setTranslation] = useState<string>('KJV');
  const [passage, setPassage] = useState<ScripturePassage>(CURATED_PASSAGES[0]);
  const [selectedVerseNumbers, setSelectedVerseNumbers] = useState<number[]>([1]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Live Sermon Listener state
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [detectLoading, setDetectLoading] = useState(false);
  const [detectError, setDetectError] = useState<string | null>(null);
  const [detections, setDetections] = useState<DetectedVerseCandidate[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  // Exegesis & AI Chat state
  const [exegesis, setExegesis] = useState<ExegesisResult | null>(null);
  const [studyLoading, setStudyLoading] = useState(false);
  const [studyError, setStudyError] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  async function handleLookup(customQuery?: string) {
    const target = (customQuery ?? query).trim();
    if (!target) return;

    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await fetch('/api/rhema/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: target, translation }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not retrieve scripture passage.');
      }
      if (!data.verses || !Array.isArray(data.verses) || data.verses.length === 0) {
        throw new Error('No verses returned for that query. Try a reference like "Romans 8:28".');
      }
      setPassage(data as ScripturePassage);
      setSelectedVerseNumbers([data.verses[0].number]);
      setExegesis(null);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Scripture lookup failed');
    } finally {
      setLookupLoading(false);
    }
  }

  function buildPayloadFromSelection(overrideVerse?: BibleVerse): OverlayVersePayload {
    if (overrideVerse) {
      return {
        reference: `${passage.book} ${passage.chapter}:${overrideVerse.number}`,
        translation: passage.translation,
        text: overrideVerse.text,
        themeLabel: passage.themeLabel,
      };
    }

    const chosen = passage.verses.filter((v) => selectedVerseNumbers.includes(v.number));
    const list = chosen.length > 0 ? chosen : passage.verses.slice(0, 2);
    const first = list[0]?.number;
    const last = list[list.length - 1]?.number;
    const rangeLabel = first === last ? `${first}` : `${first}-${last}`;
    return {
      reference: `${passage.book} ${passage.chapter}:${rangeLabel}`,
      translation: passage.translation,
      text: list.map((v) => v.text).join(' '),
      themeLabel: passage.themeLabel,
    };
  }

  function toggleVerseSelection(verseNum: number) {
    setSelectedVerseNumbers((prev) => {
      if (prev.includes(verseNum)) {
        return prev.length === 1 ? prev : prev.filter((n) => n !== verseNum);
      }
      return [...prev, verseNum].sort((a, b) => a - b);
    });
  }

  async function handleDetectVerses(textOverride?: string) {
    const sourceText = (textOverride ?? transcript).trim();
    if (!sourceText) return;

    setDetectLoading(true);
    setDetectError(null);
    try {
      const res = await fetch('/api/rhema/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: sourceText, translation }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Verse detection failed.');
      }
      setDetections((data.detections ?? []) as DetectedVerseCandidate[]);
    } catch (err) {
      setDetectError(err instanceof Error ? err.message : 'Verse detection failed.');
    } finally {
      setDetectLoading(false);
    }
  }

  function toggleMicrophone() {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicError('Live speech recognition is not supported in this browser. Paste or type sermon notes below.');
      return;
    }

    setMicError(null);
    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript + ' ';
      }
      setTranscript(combined.trim());
    };

    recognition.onerror = (event) => {
      setMicError(`Microphone error: ${event.error}`);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }

  async function handleRunExegesis() {
    const current = buildPayloadFromSelection();
    setStudyLoading(true);
    setStudyError(null);
    try {
      const res = await fetch('/api/rhema/study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference: current.reference,
          verseText: current.text,
          translation: current.translation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Exegesis request failed.');
      }
      setExegesis(data as ExegesisResult);
    } catch (err) {
      setStudyError(err instanceof Error ? err.message : 'Exegesis request failed.');
    } finally {
      setStudyLoading(false);
    }
  }

  async function handleSendChat() {
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;

    const current = activeVerse ?? buildPayloadFromSelection();
    setChatHistory((prev) => [...prev, { role: 'user', content: trimmed }]);
    setChatInput('');
    setChatLoading(true);

    try {
      const res = await fetch('/api/rhema/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          activeReference: current.reference,
          activeText: current.text,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant request failed.');
      }
      setChatHistory((prev) => [...prev, { role: 'assistant', content: data.reply || '' }]);
    } catch (err) {
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Could not complete study request.',
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  const currentSelectionPayload = buildPayloadFromSelection();

  return (
    <section className="flex flex-col h-full bg-[#121721] border border-slate-800/90 rounded-xl overflow-hidden">
      {/* Rhema AI Header + Sub-tabs */}
      <div className="px-4 py-3 border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
          <h2 className="font-display font-semibold text-sm tracking-tight text-slate-100 whitespace-nowrap">
            Rhema AI Bible
          </h2>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-[#0B0E14] rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => setTab('reader')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'reader'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Scripture
          </button>
          <button
            type="button"
            onClick={() => setTab('listener')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'listener'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Live Listener
          </button>
          <button
            type="button"
            onClick={() => setTab('exegesis')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'exegesis'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Exegesis & AI
          </button>
        </div>
      </div>

      {/* Search Bar (Always accessible in Scripture & Exegesis) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleLookup();
        }}
        className="px-4 py-3 border-b border-slate-800/80 flex items-center gap-2 bg-[#0F131B]"
      >
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search verse or topic (e.g. Psalm 91:1-4, peace, grace)..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
          />
        </div>
        <select
          value={translation}
          onChange={(e) => setTranslation(e.target.value)}
          aria-label="Bible translation"
          className="px-2.5 py-2 text-xs font-mono bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-amber-500/70"
        >
          {TRANSLATIONS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={lookupLoading || !query.trim()}
          className="px-3.5 py-2 text-xs font-medium rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white transition-colors whitespace-nowrap shrink-0"
        >
          {lookupLoading ? 'Finding...' : 'Lookup'}
        </button>
      </form>

      {/* Main Content Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {lookupError && (
          <div className="px-3.5 py-2.5 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200">
            {lookupError}
          </div>
        )}

        {tab === 'reader' && (
          <>
            {/* Quick Passage Presets */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CURATED_PASSAGES.map((item) => {
                const isSelected = passage.reference === item.reference;
                return (
                  <button
                    key={item.reference}
                    type="button"
                    onClick={() => {
                      setPassage(item);
                      setSelectedVerseNumbers([item.verses[0].number]);
                      setExegesis(null);
                    }}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                        : 'bg-[#0B0E14] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    {item.reference}
                  </button>
                );
              })}
            </div>

            {/* Passage Header + Projection Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-3 border-b border-slate-800/80">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="font-mono text-amber-400">{passage.translation}</span>
                  <span aria-hidden="true">·</span>
                  <span>{passage.themeLabel ?? 'Scripture Passage'}</span>
                </div>
                <h3 className="font-display font-semibold text-lg text-slate-100 mt-0.5">
                  {currentSelectionPayload.reference}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAddToCue(currentSelectionPayload)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-700 bg-[#0B0E14] text-slate-200 hover:border-slate-600 transition-colors whitespace-nowrap shrink-0"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  Add Cue
                </button>
                <button
                  type="button"
                  onClick={() => onCueVerse(currentSelectionPayload)}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-amber-600/50 bg-amber-600/15 text-amber-300 hover:bg-amber-600/25 transition-colors whitespace-nowrap shrink-0"
                >
                  Cue Preview
                </button>
                <button
                  type="button"
                  onClick={() => onPushLiveVerse(currentSelectionPayload)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <Radio className="w-3.5 h-3.5" />
                  Push Live
                </button>
              </div>
            </div>

            {passage.summary && (
              <p className="text-xs text-slate-400 leading-relaxed">{passage.summary}</p>
            )}

            {/* Verse List */}
            <div className="space-y-2">
              {passage.verses.map((verse) => {
                const isSelected = selectedVerseNumbers.includes(verse.number);
                return (
                  <div
                    key={verse.number}
                    onClick={() => toggleVerseSelection(verse.number)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleVerseSelection(verse.number);
                      }
                    }}
                    className={`group rounded-lg p-3.5 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500/8 border-amber-500/45'
                        : 'bg-[#0D1119] border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-xs font-semibold text-amber-400 tabular-nums shrink-0">
                          {verse.number}
                        </span>
                        <p className="font-scripture text-[15px] leading-relaxed text-slate-100">
                          {verse.text}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPushLiveVerse(buildPayloadFromSelection(verse));
                        }}
                        title="Push this single verse live"
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 px-2.5 py-1 text-[11px] font-medium rounded bg-red-600/90 hover:bg-red-500 text-white transition-opacity whitespace-nowrap shrink-0"
                      >
                        Live
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {tab === 'listener' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-semibold text-sm text-slate-100">
                  Live Sermon Listener & AI Verse Detector
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Speak into the microphone or paste sermon remarks to detect explicit citations and paraphrased allusions.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const sample =
                      'When the storms of life rise around us, remember how the Psalmist wrote that the Lord is our shepherd and we shall not want. Even when Paul wrote to the Philippians about guarding our hearts and minds in peace through prayer, God meets us right there.';
                    setTranscript(sample);
                    handleDetectVerses(sample);
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 bg-[#0B0E14] text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
                >
                  Test Excerpt
                </button>
                <button
                  type="button"
                  onClick={toggleMicrophone}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isListening
                      ? 'bg-red-600 text-white hover:bg-red-500'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {isListening ? 'Stop Mic' : 'Start Mic'}
                </button>
              </div>
            </div>

            {micError && (
              <div className="px-3 py-2 rounded-lg bg-amber-950/40 border border-amber-700/50 text-xs text-amber-200">
                {micError}
              </div>
            )}

            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={4}
              placeholder="Live speech transcript or sermon notes appear here..."
              className="w-full p-3 text-xs leading-relaxed bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500 tabular-nums">
                {transcript.trim() ? `${transcript.trim().split(/\s+/).length} words` : 'Ready to listen'}
              </span>
              <button
                type="button"
                onClick={() => handleDetectVerses()}
                disabled={detectLoading || !transcript.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {detectLoading ? 'Detecting Verses...' : 'Detect Scriptures'}
              </button>
            </div>

            {detectError && (
              <div className="px-3 py-2.5 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200">
                {detectError}
              </div>
            )}

            {/* Detected Candidates */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              {detections.length === 0 && !detectLoading ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Detected scriptures will appear here for one-click Preview or Live OBS projection.
                </p>
              ) : (
                detections.map((item, idx) => (
                  <div
                    key={`${item.reference}-${idx}`}
                    className="p-3.5 rounded-lg bg-[#0D1119] border border-slate-800 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-display font-semibold text-amber-400">
                          {item.reference}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="font-mono text-slate-400">{item.translation}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400 capitalize">{item.matchType} match</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onCueVerse({
                              reference: item.reference,
                              translation: item.translation,
                              text: item.text,
                              themeLabel: item.themeLabel,
                            })
                          }
                          className="px-2.5 py-1 text-xs font-medium rounded border border-slate-700 text-slate-200 hover:border-slate-500 transition-colors"
                        >
                          Cue
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onPushLiveVerse({
                              reference: item.reference,
                              translation: item.translation,
                              text: item.text,
                              themeLabel: item.themeLabel,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-red-600 hover:bg-red-500 text-white transition-colors"
                        >
                          <Play className="w-3 h-3" />
                          Go Live
                        </button>
                      </div>
                    </div>
                    <p className="font-scripture text-sm text-slate-200 leading-relaxed">
                      {item.text}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Matched phrase: “{item.cuePhrase}”
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'exegesis' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
              <div>
                <p className="text-xs text-slate-400">Active Study Passage</p>
                <h3 className="font-display font-semibold text-base text-slate-100">
                  {currentSelectionPayload.reference} ({currentSelectionPayload.translation})
                </h3>
              </div>
              <button
                type="button"
                onClick={handleRunExegesis}
                disabled={studyLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {studyLoading ? 'Analyzing Passage...' : 'Analyze Passage'}
              </button>
            </div>

            {studyError && (
              <div className="px-3 py-2.5 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200">
                {studyError}
              </div>
            )}

            {exegesis ? (
              <div className="space-y-5">
                <div>
                  <h4 className="text-xs font-semibold text-slate-300 mb-1.5">
                    Historical & Literary Context
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {exegesis.historicalContext}
                  </p>
                </div>

                {/* Greek / Hebrew Key Words */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-300 mb-2">
                    Original Language Key Terms
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {exegesis.keyWords.map((kw, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-lg bg-[#0D1119] border border-slate-800 space-y-1"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-scripture text-sm font-semibold text-amber-300">
                            {kw.original}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500">
                            {kw.language}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-200">{kw.transliteration}</p>
                        <p className="text-[11px] text-slate-400 leading-snug">{kw.meaning}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Clickable Cross-References */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-300 mb-2">
                    Cross-References (Click to Lookup)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {exegesis.crossReferences.map((xref, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setQuery(xref.reference);
                          setTab('reader');
                          handleLookup(xref.reference);
                        }}
                        className="text-left p-2.5 rounded-lg bg-[#0D1119] border border-slate-800 hover:border-amber-500/50 transition-colors"
                      >
                        <p className="text-xs font-semibold text-amber-400">{xref.reference}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                          {xref.connection}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Projectable Sermon Points */}
                <div>
                  <h4 className="text-xs font-semibold text-slate-300 mb-2">
                    Broadcast Sermon Callout Cards
                  </h4>
                  <div className="space-y-2">
                    {exegesis.sermonPoints.map((pt, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-lg bg-[#0D1119] border border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-100 truncate">{pt.title}</p>
                          <p className="text-[11px] text-slate-400 truncate">{pt.subtitle}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onCueSermonPoint(pt)}
                            className="px-2.5 py-1 text-xs rounded border border-slate-700 text-slate-200 hover:border-slate-500"
                          >
                            Cue
                          </button>
                          <button
                            type="button"
                            onClick={() => onPushLiveSermonPoint(pt)}
                            className="px-2.5 py-1 text-xs font-semibold rounded bg-red-600 hover:bg-red-500 text-white"
                          >
                            Live
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-2">
                Click “Analyze Passage” to generate Greek/Hebrew lexical notes, cross-references, and ready-to-project sermon lower-thirds.
              </p>
            )}

            {/* Rhema AI Theological & Study Q&A */}
            <div className="pt-3 border-t border-slate-800/80 space-y-3">
              <h4 className="text-xs font-semibold text-slate-300">Ask Rhema AI Study Assistant</h4>
              {chatHistory.length > 0 && (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {chatHistory.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-lg text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-slate-800/80 text-slate-100 ml-6'
                          : 'bg-[#0B0E14] border border-slate-800 text-slate-300 mr-4'
                      }`}
                    >
                      {msg.content}
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask about context, translation nuances, or sermon illustrations..."
                  className="flex-1 px-3 py-2 text-xs bg-[#0B0E14] border border-slate-800 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  {chatLoading ? '...' : 'Ask'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
