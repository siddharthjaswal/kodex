import { SimInput } from './types';

/** Generate the Kotlin code that the current configuration maps to. */
export function toKotlin(input: SimInput): string {
  const { flow, emissions, collectors } = input;
  const lines: string[] = [];

  if (flow.type === 'StateFlow') {
    lines.push(`// StateFlow = replay 1 + DROP_OLDEST + distinctUntilChanged + an initial value`);
    lines.push(`val state = MutableStateFlow("${flow.initialValue}")`);
  } else {
    lines.push(`val shared = MutableSharedFlow<String>(`);
    lines.push(`    replay = ${flow.replay},`);
    lines.push(`    extraBufferCapacity = ${flow.extraBufferCapacity},`);
    lines.push(`    onBufferOverflow = BufferOverflow.${flow.overflow},`);
    lines.push(`)`);
    if (flow.distinctUntilChanged) {
      lines.push(`// collected via shared.distinctUntilChanged() to drop consecutive duplicates`);
    }
  }

  const target = flow.type === 'StateFlow' ? 'state' : 'shared';

  lines.push('');
  lines.push('// Producer');
  lines.push('scope.launch {');
  const sorted = [...emissions].sort((a, b) => a.atStep - b.atStep);
  let prev = 0;
  for (const e of sorted) {
    const gap = e.atStep - prev;
    if (gap > 0) lines.push(`    delay(${gap} * UNIT)`);
    prev = e.atStep;
    if (flow.type === 'StateFlow') {
      lines.push(`    ${target}.value = "${e.value}"`);
    } else {
      lines.push(`    ${target}.emit("${e.value}")`);
    }
  }
  lines.push('}');

  for (const c of collectors) {
    lines.push('');
    lines.push(`// ${c.name} — processes one value every ${c.processSteps} step(s)`);
    lines.push('scope.launch {');
    if (c.joinStep > 0) lines.push(`    delay(${c.joinStep} * UNIT)        // subscribes late`);
    const collected = flow.distinctUntilChanged && flow.type === 'SharedFlow'
      ? `${target}.distinctUntilChanged()`
      : target;
    lines.push(`    ${collected}.collect { value ->`);
    lines.push(`        delay(${c.processSteps} * UNIT)   // work`);
    lines.push(`    }`);
    lines.push('}');
  }

  return lines.join('\n');
}
