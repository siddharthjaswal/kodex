import { useEffect, useRef } from 'react';
import { Frame, EventKind } from '../engine/types';

interface Props {
  frames: Frame[];
  step: number;
  setStep: (s: number) => void;
  playing: boolean;
  setPlaying: (b: boolean) => void;
  speed: number;
  setSpeed: (n: number) => void;
}

const ICON: Record<EventKind, string> = {
  emit: '⚡',
  buffer: '▣',
  suspend: '⏸',
  resume: '▶',
  drop: '✕',
  dedup: '≡',
  receive: '↓',
  process: '✓',
  join: '+',
};

export default function Timeline({ frames, step, setStep, playing, setPlaying, speed, setSpeed }: Props) {
  const last = frames.length - 1;
  const atEnd = step >= last;
  const logRef = useRef<HTMLDivElement>(null);

  // cumulative log up to current step
  const log: { step: number; kind: EventKind; text: string }[] = [];
  for (let i = 0; i <= Math.min(step, last); i++) {
    for (const e of frames[i].events) log.push({ step: frames[i].step, kind: e.kind, text: e.text });
  }

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' });
  }, [step]);

  return (
    <div className="timeline">
      <div className="transport">
        <button className="tbtn" onClick={() => setStep(0)} title="restart">⏮</button>
        <button className="tbtn" onClick={() => setStep(Math.max(0, step - 1))} title="step back">◀</button>
        <button
          className="tbtn play"
          onClick={() => (atEnd ? (setStep(0), setPlaying(true)) : setPlaying(!playing))}
          title="play / pause"
        >
          {playing ? '⏸' : '▶'}
        </button>
        <button className="tbtn" onClick={() => setStep(Math.min(last, step + 1))} title="step forward">▶</button>
        <button className="tbtn" onClick={() => setStep(last)} title="jump to end">⏭</button>

        <input
          className="scrub"
          type="range"
          min={0}
          max={last}
          value={step}
          onChange={(e) => setStep(+e.target.value)}
        />
        <span className="stepcount">{step} / {last}</span>

        <label className="speed">
          speed
          <select value={speed} onChange={(e) => setSpeed(+e.target.value)}>
            <option value={1200}>0.5×</option>
            <option value={700}>1×</option>
            <option value={400}>2×</option>
            <option value={200}>4×</option>
          </select>
        </label>
      </div>

      <div className="log" ref={logRef}>
        {log.length === 0 && <div className="logempty">Press play to run the simulation.</div>}
        {log.map((l, i) => (
          <div className={`logrow ${l.kind}`} key={i}>
            <span className="ls">{l.step}</span>
            <span className="li">{ICON[l.kind]}</span>
            <span className="lt">{l.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
