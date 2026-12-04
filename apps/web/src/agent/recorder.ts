import type { DecisionStep, MessagePart } from '@/db/types';
import type { TurnEvent } from './events';

// Registra o que as tools realmente fizeram neste turno: vira os chips na tela e os passos no detalhe da decisão.
export class TurnRecorder {
  readonly steps: DecisionStep[] = [];
  readonly chips: string[] = [];
  readonly parts: MessagePart[] = [];
  readonly ruleDecisions: { text: string; rule: string }[] = [];
  kbTried = false;
  transferred = false;

  constructor(private readonly emit: (event: TurnEvent) => void) {}

  async step<T>(tool: string, chip: string, input: string, run: () => Promise<{ value: T; output: string }>): Promise<T> {
    const started = Date.now();
    this.emit({ type: 'action', label: chip, state: 'running' });
    try {
      const { value, output } = await run();
      this.steps.push({ tool, input, output, ms: Date.now() - started, ok: true });
      this.chips.push(chip);
      this.emit({ type: 'action', label: chip, state: 'done' });
      return value;
    } catch (err) {
      this.steps.push({ tool, input, output: err instanceof Error ? err.message : 'falhou', ms: Date.now() - started, ok: false });
      this.emit({ type: 'action', label: chip, state: 'failed' });
      throw err;
    }
  }

  chip(label: string) {
    this.chips.push(label);
    this.emit({ type: 'action', label, state: 'done' });
  }

  part(part: MessagePart) {
    this.parts.push(part);
    this.emit({ type: 'part', part });
  }

  rule(text: string, rule: string) {
    this.ruleDecisions.push({ text, rule });
  }
}
