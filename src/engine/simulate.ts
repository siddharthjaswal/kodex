import {
  SimInput,
  Frame,
  SimEvent,
  OverflowPolicy,
  Counters,
} from './types';

/**
 * Deterministic, step-based simulation of a Kotlin StateFlow / SharedFlow.
 *
 * The model mirrors kotlinx.coroutines' hot-flow semantics:
 *   - buffer capacity   = replay + extraBufferCapacity
 *   - new collectors begin at the head of the replay window
 *   - a slow collector that hasn't drained the buffer back-pressures the
 *     emitter according to `onBufferOverflow` (SUSPEND / DROP_OLDEST / DROP_LATEST)
 *   - StateFlow == SharedFlow(replay = 1, DROP_OLDEST) + distinctUntilChanged
 *     + a mandatory initial value, and `.value =` never suspends.
 *
 * Time is discrete: at each "step" the producer may emit, collectors may
 * receive/finish, and we snapshot a Frame the UI can replay.
 */

interface ColRT {
  id: string;
  name: string;
  joinStep: number;
  processSteps: number;
  active: boolean;
  /** seq of the next value this collector will consume */
  nextSeq: number;
  /** step at which the current processing finishes (-1 = idle) */
  busyUntil: number;
  busyStart: number;
  current: number | null;
  received: number;
  missed: number;
}

const HARD_CAP = 400;

export function simulate(input: SimInput): Frame[] {
  const { flow } = input;

  const effReplay = flow.type === 'StateFlow' ? 1 : Math.max(0, flow.replay);
  const effExtra = flow.type === 'StateFlow' ? 0 : Math.max(0, flow.extraBufferCapacity);
  const capacity = effReplay + effExtra;
  const distinct = flow.type === 'StateFlow' ? true : flow.distinctUntilChanged;
  let overflow: OverflowPolicy = flow.type === 'StateFlow' ? 'DROP_OLDEST' : flow.overflow;
  // Kotlin requires capacity > 0 for any DROP_* policy; fall back to SUSPEND.
  if (capacity === 0 && overflow !== 'SUSPEND') overflow = 'SUSPEND';

  const stored: { seq: number; value: string }[] = [];
  let seqCounter = 0;
  let lastValue: string | undefined;

  const counters: Counters = { emitted: 0, droppedOldest: 0, droppedLatest: 0, dedup: 0 };

  if (flow.type === 'StateFlow') {
    stored.push({ seq: 0, value: flow.initialValue });
    lastValue = flow.initialValue;
    seqCounter = 1;
    counters.emitted = 1;
  }

  const cols: ColRT[] = input.collectors.map((c) => ({
    id: c.id,
    name: c.name,
    joinStep: Math.max(0, c.joinStep),
    processSteps: Math.max(1, c.processSteps),
    active: false,
    nextSeq: 0,
    busyUntil: -1,
    busyStart: -1,
    current: null,
    received: 0,
    missed: 0,
  }));

  const sortedEm = [...input.emissions].sort((a, b) => a.atStep - b.atStep);
  let emPtr = 0;
  const backlog: string[] = [];
  let suspended = false;

  const activeCols = () => cols.filter((c) => c.active);
  const pending = () => {
    const a = activeCols();
    if (a.length === 0) return 0;
    const slowest = Math.min(...a.map((c) => c.nextSeq));
    return seqCounter - slowest;
  };
  const hasReady = () =>
    activeCols().some((c) => c.busyUntil < 0 && c.current === null && c.nextSeq === seqCounter);
  const canAccept = () => (capacity > 0 ? pending() < capacity : hasReady());
  const replayFloor = () => Math.max(0, seqCounter - effReplay);
  const bufferFloor = () => {
    const a = activeCols();
    const slowest = a.length ? Math.min(...a.map((c) => c.nextSeq)) : seqCounter;
    return Math.min(slowest, replayFloor());
  };

  const dropOldest = (events: SimEvent[]): boolean => {
    const a = activeCols();
    if (!a.length) return false;
    const slowest = Math.min(...a.map((c) => c.nextSeq));
    let dropped = false;
    for (const c of a) {
      if (c.nextSeq === slowest) {
        c.nextSeq = slowest + 1;
        c.missed++;
        dropped = true;
      }
    }
    if (dropped) {
      counters.droppedOldest++;
      events.push({
        kind: 'drop',
        text: `DROP_OLDEST — evicted "${stored[slowest]?.value}" (seq ${slowest}); slow collector(s) skipped it`,
      });
    }
    return dropped;
  };

  const accept = (v: string, events: SimEvent[], note: string) => {
    stored.push({ seq: seqCounter, value: v });
    lastValue = v;
    seqCounter++;
    counters.emitted++;
    events.push({ kind: 'emit', text: note });
  };

  const frames: Frame[] = [];
  let step = 0;
  let endedSuspended = false;

  while (step < HARD_CAP) {
    const events: SimEvent[] = [];

    // (a) join collectors scheduled for this step
    for (const c of cols) {
      if (!c.active && c.joinStep === step) {
        c.active = true;
        c.nextSeq = Math.max(0, seqCounter - effReplay);
        c.busyUntil = -1;
        c.current = null;
        const willReplay = seqCounter - c.nextSeq;
        events.push({
          kind: 'join',
          text:
            willReplay > 0
              ? `${c.name} subscribes — gets ${willReplay} replayed value${willReplay > 1 ? 's' : ''}`
              : `${c.name} subscribes — no replay, sees only future emissions`,
        });
      }
    }

    // (b) finish in-flight processing
    for (const c of activeCols()) {
      if (c.busyUntil === step && c.current !== null) {
        events.push({ kind: 'process', text: `${c.name} finished "${stored[c.current].value}"` });
        c.current = null;
        c.busyUntil = -1;
      }
    }

    // (c) resume a suspended emitter if a slot freed up last step
    if (suspended && backlog.length && canAccept()) {
      const v = backlog[0];
      if (distinct && v === lastValue) {
        backlog.shift();
        counters.dedup++;
        events.push({ kind: 'dedup', text: `Duplicate "${v}" skipped (distinctUntilChanged)` });
      } else {
        accept(v, events, `Emitter resumed → accepted "${v}"`);
        events[events.length - 1].kind = 'resume';
        backlog.shift();
      }
      suspended = false;
    }

    // (d) enqueue emissions due by this step
    while (emPtr < sortedEm.length && sortedEm[emPtr].atStep <= step) {
      backlog.push(sortedEm[emPtr].value);
      emPtr++;
    }

    // (e) drain backlog through the buffer
    while (!suspended && backlog.length) {
      const v = backlog[0];

      if (distinct && v === lastValue) {
        backlog.shift();
        counters.dedup++;
        events.push({
          kind: 'dedup',
          text: `"${v}" equals current value → no emission (distinctUntilChanged)`,
        });
        continue;
      }

      if (canAccept()) {
        backlog.shift();
        accept(v, events, capacity > 0 ? `Emitted "${v}" → buffered` : `Emitted "${v}" → handed off`);
        continue;
      }

      // buffer full: apply overflow policy
      if (overflow === 'SUSPEND') {
        suspended = true;
        events.push({
          kind: 'suspend',
          text: `Buffer full → emit("${v}") SUSPENDS (back-pressure on producer)`,
        });
        break;
      } else if (overflow === 'DROP_LATEST') {
        backlog.shift();
        counters.droppedLatest++;
        events.push({ kind: 'drop', text: `DROP_LATEST — buffer full, discarded incoming "${v}"` });
        continue;
      } else {
        // DROP_OLDEST
        if (!dropOldest(events)) {
          suspended = true;
          events.push({ kind: 'suspend', text: `No room and nothing to drop → emit suspends` });
          break;
        }
        continue;
      }
    }

    // (f) each idle collector consumes one available value
    for (const c of activeCols()) {
      const idle = c.busyUntil < 0 && c.current === null;
      if (idle && c.nextSeq < seqCounter) {
        const seq = c.nextSeq;
        c.current = seq;
        c.busyStart = step;
        c.busyUntil = step + c.processSteps;
        c.received++;
        c.nextSeq = seq + 1;
        events.push({ kind: 'receive', text: `${c.name} received "${stored[seq].value}"` });
      }
    }

    // snapshot
    const bf = bufferFloor();
    const processingSeqs = new Set(
      activeCols()
        .filter((c) => c.current !== null)
        .map((c) => c.current as number),
    );
    const buffer = [];
    for (let s = bf; s < seqCounter; s++) {
      if (processingSeqs.has(s)) continue;
      buffer.push({ seq: s, value: stored[s].value, inReplay: s >= seqCounter - effReplay });
    }

    const emitterStatus = suspended
      ? 'suspended'
      : emPtr >= sortedEm.length && backlog.length === 0
        ? 'done'
        : 'idle';

    frames.push({
      step,
      buffer,
      emitter: { status: emitterStatus, value: suspended ? backlog[0] : undefined },
      collectors: cols.map((c) => ({
        id: c.id,
        name: c.name,
        status: !c.active ? 'waiting' : c.current !== null ? 'processing' : 'idle',
        joined: c.active,
        current: c.current !== null ? { seq: c.current, value: stored[c.current].value } : null,
        receivedCount: c.received,
        missed: c.missed,
        progress:
          c.current !== null ? Math.min(1, (step - c.busyStart) / c.processSteps) : 0,
      })),
      events,
      counters: { ...counters },
      capacity,
    });

    // termination checks
    const allEnqueued = emPtr >= sortedEm.length && backlog.length === 0;
    const noFutureJoin = !cols.some((c) => !c.active && c.joinStep > step);
    const allIdle = activeCols().every((c) => c.current === null);

    if (allEnqueued && !suspended && allIdle) break; // quiescent

    if (suspended && backlog.length && activeCols().length === 0 && noFutureJoin) {
      endedSuspended = true; // emitter parked forever (the classic gotcha)
      break;
    }

    step++;
  }

  if (step >= HARD_CAP - 1 && suspended) endedSuspended = true;
  if (frames.length) frames[frames.length - 1].endedSuspended = endedSuspended || suspended;
  return frames;
}
