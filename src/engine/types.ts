// Core domain types for the flow simulation.

export type FlowType = 'StateFlow' | 'SharedFlow';
export type OverflowPolicy = 'SUSPEND' | 'DROP_OLDEST' | 'DROP_LATEST';

export interface FlowConfig {
  type: FlowType;
  /** SharedFlow only. StateFlow is forced to replay = 1. */
  replay: number;
  /** SharedFlow only. StateFlow is forced to 0. */
  extraBufferCapacity: number;
  /** SharedFlow only. StateFlow is forced to DROP_OLDEST. */
  overflow: OverflowPolicy;
  /** SharedFlow optional. StateFlow is forced to true (distinctUntilChanged). */
  distinctUntilChanged: boolean;
  /** StateFlow only — the mandatory initial value. */
  initialValue: string;
}

export interface Emission {
  id: string;
  value: string;
  atStep: number;
}

export interface CollectorConfig {
  id: string;
  name: string;
  joinStep: number;
  /** How many steps the collector takes to process one value (its "speed"). */
  processSteps: number;
}

export interface SimInput {
  flow: FlowConfig;
  emissions: Emission[];
  collectors: CollectorConfig[];
}

export type EventKind =
  | 'emit'
  | 'buffer'
  | 'suspend'
  | 'resume'
  | 'drop'
  | 'dedup'
  | 'receive'
  | 'process'
  | 'join';

export interface SimEvent {
  kind: EventKind;
  text: string;
}

export interface BufferChip {
  seq: number;
  value: string;
  inReplay: boolean;
}

export type CollectorStatus = 'waiting' | 'idle' | 'processing' | 'gone';

export interface CollectorView {
  id: string;
  name: string;
  status: CollectorStatus;
  joined: boolean;
  current: { seq: number; value: string } | null;
  receivedCount: number;
  missed: number;
  /** 0..1 progress through the current value's processing. */
  progress: number;
}

export interface Counters {
  emitted: number;
  droppedOldest: number;
  droppedLatest: number;
  dedup: number;
}

export interface Frame {
  step: number;
  buffer: BufferChip[];
  emitter: { status: 'idle' | 'emitting' | 'suspended' | 'done'; value?: string };
  collectors: CollectorView[];
  events: SimEvent[];
  counters: Counters;
  capacity: number;
  endedSuspended?: boolean;
}
