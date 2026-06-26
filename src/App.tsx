import { useEffect, useMemo, useState } from 'react';
import { simulate } from './engine/simulate';
import { toKotlin } from './engine/kotlin';
import { PRESETS } from './engine/presets';
import { FlowConfig, Emission, CollectorConfig, SimInput } from './engine/types';
import ConfigPanel from './components/ConfigPanel';
import Stage from './components/Stage';
import Timeline from './components/Timeline';

const initial = PRESETS[0].input;

export default function App() {
  const [flow, setFlow] = useState<FlowConfig>(initial.flow);
  const [emissions, setEmissions] = useState<Emission[]>(initial.emissions);
  const [collectors, setCollectors] = useState<CollectorConfig[]>(initial.collectors);
  const [activePreset, setActivePreset] = useState<string>(PRESETS[0].id);

  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(700);

  const input: SimInput = useMemo(() => ({ flow, emissions, collectors }), [flow, emissions, collectors]);
  const frames = useMemo(() => simulate(input), [input]);
  const kotlin = useMemo(() => toKotlin(input), [input]);

  // clamp step when the simulation length changes
  useEffect(() => {
    setStep((s) => Math.min(s, frames.length - 1));
  }, [frames.length]);

  // reset to start whenever the configuration changes
  useEffect(() => {
    setStep(0);
    setPlaying(false);
  }, [input]);

  // playback loop
  useEffect(() => {
    if (!playing) return;
    if (step >= frames.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((s) => Math.min(s + 1, frames.length - 1)), speed);
    return () => clearTimeout(t);
  }, [playing, step, frames.length, speed]);

  const frame = frames[Math.min(step, frames.length - 1)] ?? frames[0];

  function loadPreset(id: string) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    setFlow({ ...p.input.flow });
    setEmissions(p.input.emissions.map((e) => ({ ...e })));
    setCollectors(p.input.collectors.map((c) => ({ ...c })));
    setActivePreset(id);
  }

  function markDirty() {
    setActivePreset('');
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">⟿</span>
          <div>
            <h1>Flow Playground</h1>
            <p>Watch Kotlin <b>StateFlow</b> &amp; <b>SharedFlow</b> emit, buffer, replay and drop.</p>
          </div>
        </div>
        <a className="ghlink" href="https://kotlinlang.org/api/kotlinx.coroutines/kotlinx-coroutines-core/kotlinx.coroutines.flow/-shared-flow/" target="_blank" rel="noreferrer">
          docs ↗
        </a>
      </header>

      <div className="layout">
        <ConfigPanel
          flow={flow}
          setFlow={(f) => { setFlow(f); markDirty(); }}
          emissions={emissions}
          setEmissions={(e) => { setEmissions(e); markDirty(); }}
          collectors={collectors}
          setCollectors={(c) => { setCollectors(c); markDirty(); }}
          presets={PRESETS}
          activePreset={activePreset}
          loadPreset={loadPreset}
          kotlin={kotlin}
        />

        <main className="main">
          <Stage frame={frame} />
          <Timeline
            frames={frames}
            step={step}
            setStep={(s) => { setStep(s); setPlaying(false); }}
            playing={playing}
            setPlaying={setPlaying}
            speed={speed}
            setSpeed={setSpeed}
          />
        </main>
      </div>
    </div>
  );
}
