import { FlowConfig, Emission, CollectorConfig, OverflowPolicy } from '../engine/types';
import { Preset } from '../engine/presets';

interface Props {
  flow: FlowConfig;
  setFlow: (f: FlowConfig) => void;
  emissions: Emission[];
  setEmissions: (e: Emission[]) => void;
  collectors: CollectorConfig[];
  setCollectors: (c: CollectorConfig[]) => void;
  presets: Preset[];
  activePreset: string;
  loadPreset: (id: string) => void;
  kotlin: string;
}

let idc = 1000;
const newId = () => `x${idc++}`;

export default function ConfigPanel(props: Props) {
  const { flow, setFlow, emissions, setEmissions, collectors, setCollectors, presets, activePreset, loadPreset, kotlin } = props;
  const isState = flow.type === 'StateFlow';
  const capacity = isState ? 1 : flow.replay + flow.extraBufferCapacity;
  const dropNeedsBuffer = !isState && flow.overflow !== 'SUSPEND' && capacity === 0;

  return (
    <aside className="panel">
      <section className="card">
        <h2>Scenarios</h2>
        <select className="presetSelect" value={activePreset} onChange={(e) => loadPreset(e.target.value)}>
          <option value="" disabled>
            {activePreset ? '' : '— custom configuration —'}
          </option>
          {presets.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        {activePreset ? (
          <p className="blurb">{presets.find((p) => p.id === activePreset)?.blurb}</p>
        ) : (
          <p className="blurb">Custom setup — tweak anything below, or pick a scenario to start from.</p>
        )}
      </section>

      <section className="card">
        <h2>Flow</h2>
        <div className="seg">
          {(['StateFlow', 'SharedFlow'] as const).map((t) => (
            <button
              key={t}
              className={flow.type === t ? 'segbtn on' : 'segbtn'}
              onClick={() => setFlow({ ...flow, type: t })}
            >
              {t}
            </button>
          ))}
        </div>

        {isState ? (
          <>
            <label className="field">
              <span>initial value</span>
              <input
                value={flow.initialValue}
                onChange={(e) => setFlow({ ...flow, initialValue: e.target.value })}
              />
            </label>
            <p className="locked">
              Locked: <code>replay = 1</code> · <code>DROP_OLDEST</code> · <code>distinctUntilChanged</code> · always has a value · <code>.value =</code> never suspends.
            </p>
          </>
        ) : (
          <>
            <label className="field">
              <span>replay</span>
              <input
                type="number"
                min={0}
                max={12}
                value={flow.replay}
                onChange={(e) => setFlow({ ...flow, replay: clamp(+e.target.value, 0, 12) })}
              />
            </label>
            <label className="field">
              <span>extraBufferCapacity</span>
              <input
                type="number"
                min={0}
                max={12}
                value={flow.extraBufferCapacity}
                onChange={(e) => setFlow({ ...flow, extraBufferCapacity: clamp(+e.target.value, 0, 12) })}
              />
            </label>
            <label className="field">
              <span>onBufferOverflow</span>
              <select
                value={flow.overflow}
                onChange={(e) => setFlow({ ...flow, overflow: e.target.value as OverflowPolicy })}
              >
                <option value="SUSPEND">SUSPEND</option>
                <option value="DROP_OLDEST">DROP_OLDEST</option>
                <option value="DROP_LATEST">DROP_LATEST</option>
              </select>
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={flow.distinctUntilChanged}
                onChange={(e) => setFlow({ ...flow, distinctUntilChanged: e.target.checked })}
              />
              <span>distinctUntilChanged</span>
            </label>
            <div className={dropNeedsBuffer ? 'capnote warn' : 'capnote'}>
              buffer capacity = replay + extra = <b>{capacity}</b>
              {dropNeedsBuffer && (
                <div className="warnmsg">
                  ⚠ Kotlin requires capacity &gt; 0 for DROP_* policies — treated as SUSPEND.
                </div>
              )}
            </div>
          </>
        )}
      </section>

      <section className="card">
        <div className="cardhead">
          <h2>Emissions</h2>
          <button
            className="add"
            onClick={() =>
              setEmissions([
                ...emissions,
                { id: newId(), value: String(emissions.length + 1), atStep: lastStep(emissions) + 1 },
              ])
            }
          >
            + emit
          </button>
        </div>
        <div className="rows">
          <div className="rowhead">
            <span>value</span>
            <span>@ step</span>
            <span />
          </div>
          {emissions.map((e) => (
            <div className="row" key={e.id}>
              <input
                value={e.value}
                onChange={(ev) => setEmissions(emissions.map((x) => (x.id === e.id ? { ...x, value: ev.target.value } : x)))}
              />
              <input
                type="number"
                min={0}
                value={e.atStep}
                onChange={(ev) =>
                  setEmissions(emissions.map((x) => (x.id === e.id ? { ...x, atStep: clamp(+ev.target.value, 0, 60) } : x)))
                }
              />
              <button className="del" onClick={() => setEmissions(emissions.filter((x) => x.id !== e.id))}>×</button>
            </div>
          ))}
          {emissions.length === 0 && <p className="empty">No emissions.</p>}
        </div>
      </section>

      <section className="card">
        <div className="cardhead">
          <h2>Collectors</h2>
          <button
            className="add"
            onClick={() =>
              setCollectors([
                ...collectors,
                { id: newId(), name: `C${collectors.length + 1}`, joinStep: 0, processSteps: 2 },
              ])
            }
          >
            + collector
          </button>
        </div>
        <div className="rows">
          <div className="rowhead wide">
            <span>name</span>
            <span>joins@</span>
            <span>speed</span>
            <span />
          </div>
          {collectors.map((c) => (
            <div className="row wide" key={c.id}>
              <input
                value={c.name}
                onChange={(ev) => setCollectors(collectors.map((x) => (x.id === c.id ? { ...x, name: ev.target.value } : x)))}
              />
              <input
                type="number"
                min={0}
                value={c.joinStep}
                onChange={(ev) =>
                  setCollectors(collectors.map((x) => (x.id === c.id ? { ...x, joinStep: clamp(+ev.target.value, 0, 60) } : x)))
                }
              />
              <input
                type="number"
                min={1}
                value={c.processSteps}
                title="steps to process one value"
                onChange={(ev) =>
                  setCollectors(collectors.map((x) => (x.id === c.id ? { ...x, processSteps: clamp(+ev.target.value, 1, 20) } : x)))
                }
              />
              <button className="del" onClick={() => setCollectors(collectors.filter((x) => x.id !== c.id))}>×</button>
            </div>
          ))}
          {collectors.length === 0 && <p className="empty">No collectors — emissions have nowhere to go.</p>}
        </div>
      </section>

      <section className="card">
        <h2>Kotlin</h2>
        <pre className="kotlin"><code>{kotlin}</code></pre>
      </section>
    </aside>
  );
}

function clamp(n: number, lo: number, hi: number) {
  if (Number.isNaN(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}
function lastStep(emissions: Emission[]) {
  return emissions.reduce((m, e) => Math.max(m, e.atStep), -1);
}
