export type TraceStep = {
  timestamp: number;
  type: 'ToolCall' | 'ToolResult' | 'Message';
  name?: string;
  data: any;
};

/**
 * The Observer listens to session events and builds a coherent Trace.
 * This trace is then fed to the Distiller to create new Skills.
 */
export class Observer {
  private currentTrace: TraceStep[] = [];

  record(step: TraceStep) {
    console.log(`[Observer] Recording ${step.type} event...`);
    this.currentTrace.push(step);
  }

  getTrace(): TraceStep[] {
    return this.currentTrace;
  }

  clear() {
    this.currentTrace = [];
  }

  serialize(): string {
    return JSON.stringify(this.currentTrace, null, 2);
  }
}
