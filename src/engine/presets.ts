import { SimInput } from './types';

export interface Preset {
  id: string;
  name: string;
  blurb: string;
  input: SimInput;
}

const em = (value: string, atStep: number, i: number) => ({ id: `e${i}`, value, atStep });
const burst = (values: string[], start = 0, gap = 1) =>
  values.map((v, i) => em(v, start + i * gap, i));

export const PRESETS: Preset[] = [
  {
    id: 'stateflow-conflation',
    name: 'StateFlow · conflation',
    blurb:
      'Fast producer, slow collector. StateFlow keeps only the latest — the collector skips intermediates but always lands on the newest value.',
    input: {
      flow: {
        type: 'StateFlow',
        replay: 1,
        extraBufferCapacity: 0,
        overflow: 'DROP_OLDEST',
        distinctUntilChanged: true,
        initialValue: '0',
      },
      emissions: burst(['1', '2', '3', '4', '5', '6'], 0, 1),
      collectors: [{ id: 'c1', name: 'UI', joinStep: 0, processSteps: 3 }],
    },
  },
  {
    id: 'stateflow-dedup',
    name: 'StateFlow · dedup trap',
    blurb:
      'Emit the same value twice (Error → Error). StateFlow swallows the duplicate, so the retry UI never re-fires. This is why events need SharedFlow.',
    input: {
      flow: {
        type: 'StateFlow',
        replay: 1,
        extraBufferCapacity: 0,
        overflow: 'DROP_OLDEST',
        distinctUntilChanged: true,
        initialValue: 'Idle',
      },
      emissions: [em('Error', 1, 0), em('Error', 3, 1), em('Loaded', 5, 2)],
      collectors: [{ id: 'c1', name: 'Screen', joinStep: 0, processSteps: 1 }],
    },
  },
  {
    id: 'shared-replay0-late',
    name: 'SharedFlow · replay 0, late join',
    blurb:
      'A collector that subscribes late misses every event emitted before it joined (replay = 0). Correct semantics for one-off events.',
    input: {
      flow: {
        type: 'SharedFlow',
        replay: 0,
        extraBufferCapacity: 8,
        overflow: 'SUSPEND',
        distinctUntilChanged: false,
        initialValue: '',
      },
      emissions: burst(['A', 'B', 'C', 'D', 'E'], 0, 1),
      collectors: [
        { id: 'c1', name: 'Early', joinStep: 0, processSteps: 1 },
        { id: 'c2', name: 'Late', joinStep: 3, processSteps: 1 },
      ],
    },
  },
  {
    id: 'shared-replay1-late',
    name: 'SharedFlow · replay 1, late join',
    blurb:
      'Same setup, replay = 1. The late collector immediately gets the last value on subscribe — a StateFlow-like cache.',
    input: {
      flow: {
        type: 'SharedFlow',
        replay: 1,
        extraBufferCapacity: 8,
        overflow: 'DROP_OLDEST',
        distinctUntilChanged: false,
        initialValue: '',
      },
      emissions: burst(['A', 'B', 'C', 'D', 'E'], 0, 1),
      collectors: [
        { id: 'c1', name: 'Early', joinStep: 0, processSteps: 1 },
        { id: 'c2', name: 'Late', joinStep: 3, processSteps: 1 },
      ],
    },
  },
  {
    id: 'shared-suspend',
    name: 'SharedFlow · SUSPEND back-pressure',
    blurb:
      'replay 0, extraBuffer 1, SUSPEND. The producer cannot outrun the slow collector — emit() suspends until a slot frees.',
    input: {
      flow: {
        type: 'SharedFlow',
        replay: 0,
        extraBufferCapacity: 1,
        overflow: 'SUSPEND',
        distinctUntilChanged: false,
        initialValue: '',
      },
      emissions: burst(['1', '2', '3', '4', '5'], 0, 1),
      collectors: [{ id: 'c1', name: 'Worker', joinStep: 0, processSteps: 3 }],
    },
  },
  {
    id: 'shared-drop-oldest',
    name: 'SharedFlow · DROP_OLDEST',
    blurb:
      'Same fast producer, but DROP_OLDEST. emit() never suspends; the oldest buffered value is evicted so the collector converges on recent values.',
    input: {
      flow: {
        type: 'SharedFlow',
        replay: 1,
        extraBufferCapacity: 1,
        overflow: 'DROP_OLDEST',
        distinctUntilChanged: false,
        initialValue: '',
      },
      emissions: burst(['1', '2', '3', '4', '5', '6'], 0, 1),
      collectors: [{ id: 'c1', name: 'Worker', joinStep: 0, processSteps: 3 }],
    },
  },
  {
    id: 'shared-drop-latest',
    name: 'SharedFlow · DROP_LATEST',
    blurb:
      'DROP_LATEST keeps what is buffered and throws away the incoming value when full — the opposite trade-off to DROP_OLDEST.',
    input: {
      flow: {
        type: 'SharedFlow',
        replay: 1,
        extraBufferCapacity: 1,
        overflow: 'DROP_LATEST',
        distinctUntilChanged: false,
        initialValue: '',
      },
      emissions: burst(['1', '2', '3', '4', '5', '6'], 0, 1),
      collectors: [{ id: 'c1', name: 'Worker', joinStep: 0, processSteps: 3 }],
    },
  },
  {
    id: 'shared-suspend-forever',
    name: 'SharedFlow · the suspend-forever gotcha',
    blurb:
      'replay 0, extraBuffer 0, SUSPEND, and NO collectors. emit() has nowhere to go and suspends forever. Use tryEmit() or add buffer to avoid it.',
    input: {
      flow: {
        type: 'SharedFlow',
        replay: 0,
        extraBufferCapacity: 0,
        overflow: 'SUSPEND',
        distinctUntilChanged: false,
        initialValue: '',
      },
      emissions: [em('event', 0, 0)],
      collectors: [],
    },
  },
];
