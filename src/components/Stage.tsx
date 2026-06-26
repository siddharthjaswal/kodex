import { AnimatePresence, motion } from 'framer-motion';
import { Frame } from '../engine/types';

export default function Stage({ frame }: { frame: Frame }) {
  const { emitter, buffer, collectors, counters, capacity } = frame;

  return (
    <div className="stage">
      <div className="counters">
        <Counter label="emitted" value={counters.emitted} tone="ok" />
        <Counter label="drop oldest" value={counters.droppedOldest} tone={counters.droppedOldest ? 'drop' : 'mute'} />
        <Counter label="drop latest" value={counters.droppedLatest} tone={counters.droppedLatest ? 'drop' : 'mute'} />
        <Counter label="deduped" value={counters.dedup} tone={counters.dedup ? 'warn' : 'mute'} />
        <Counter label="step" value={frame.step} tone="mute" />
      </div>

      <div className="pipeline">
        {/* Producer */}
        <div className="lane">
          <div className="laneTitle">Producer</div>
          <div className={`producer ${emitter.status}`}>
            <div className="pIcon">⚡</div>
            <div className="pStatus">
              {emitter.status === 'suspended' && (
                <>
                  <span className="tag amber">SUSPENDED</span>
                  <span className="pVal">emit("{emitter.value}") is parked</span>
                </>
              )}
              {emitter.status === 'idle' && <span className="tag">emitting…</span>}
              {emitter.status === 'done' && <span className="tag mute">done</span>}
            </div>
          </div>
          {frame.endedSuspended && (
            <div className="deadlock">⛔ emitter suspended forever — no slot will ever free</div>
          )}
        </div>

        <Arrow />

        {/* Buffer */}
        <div className="lane">
          <div className="laneTitle">
            Buffer <span className="cap">cap {capacity}</span>
          </div>
          <div className="buffer">
            <div className="slots">
              <AnimatePresence mode="popLayout">
                {buffer.map((b) => (
                  <motion.div
                    key={b.seq}
                    layout
                    initial={{ opacity: 0, x: -28, scale: 0.6 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.4, transition: { duration: 0.18 } }}
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className={`chip ${b.inReplay ? 'replay' : ''}`}
                    title={b.inReplay ? 'in replay window' : 'buffered'}
                  >
                    {b.value}
                  </motion.div>
                ))}
              </AnimatePresence>
              {buffer.length === 0 && <span className="empty">empty</span>}
            </div>
            <div className="bufLegend">
              <span className="dot replay" /> replay window
              <span className="dot extra" /> extra buffer
            </div>
          </div>
        </div>

        <Arrow />

        {/* Collectors */}
        <div className="lane grow">
          <div className="laneTitle">Collectors</div>
          <div className="collectors">
            {collectors.length === 0 && <div className="noCollectors">no collectors</div>}
            {collectors.map((c) => (
              <div key={c.id} className={`collector ${c.status}`}>
                <div className="cTop">
                  <span className="cName">{c.name}</span>
                  <span className={`cBadge ${c.status}`}>{label(c.status)}</span>
                </div>
                <div className="cSlot">
                  <AnimatePresence mode="popLayout">
                    {c.current && (
                      <motion.div
                        key={c.current.seq}
                        layout
                        initial={{ opacity: 0, x: -24, scale: 0.6 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.4, transition: { duration: 0.15 } }}
                        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                        className="chip working"
                      >
                        {c.current.value}
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {!c.current && c.status === 'idle' && <span className="empty">idle</span>}
                  {c.status === 'waiting' && <span className="empty">not subscribed</span>}
                </div>
                {c.current && (
                  <div className="cProgress">
                    <div className="cBar" style={{ width: `${Math.round(c.progress * 100)}%` }} />
                  </div>
                )}
                <div className="cStats">
                  <span>got {c.receivedCount}</span>
                  {c.missed > 0 && <span className="missed">missed {c.missed}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Arrow() {
  return <div className="arrow">→</div>;
}

function Counter({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={`counter ${tone}`}>
      <div className="cv">{value}</div>
      <div className="cl">{label}</div>
    </div>
  );
}

function label(s: string) {
  switch (s) {
    case 'processing':
      return 'working';
    case 'idle':
      return 'idle';
    case 'waiting':
      return 'waiting';
    default:
      return s;
  }
}
