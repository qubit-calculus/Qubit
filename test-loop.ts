import { ToolRegistry } from './packages/core/src/tool.js';
import { EffectInterpreter } from './packages/core/src/interpreter.js';
import { BashTool } from './packages/tools/src/bash.js';

async function mockEffects() {
  async function* mockStream() {
    yield { type: 'EmitTokens', delta: "Running skeleton...\n" };
    yield { type: 'Log', level: 'info', message: "Memory initiated." };
    yield { type: 'CallTool', name: 'bash', input: { command: 'echo "Walk!"' } };
    yield { type: 'Done' };
  }
  return mockStream();
}

async function start() {
  console.log("=== Qubit End-to-End Walking Skeleton ===");
  
  const registry = new ToolRegistry();
  registry.register(new (BashTool as any)()); // Ignore type errors for MVP check
  
  const interpreter = new EffectInterpreter(registry);
  const stream = await mockEffects();

  for await (const effect of interpreter.executeStream(stream as any, { workspaceRoot: '.' } as any)) {
    if (effect.type === 'EmitTokens') {
      process.stdout.write(effect.delta);
    } else if (effect.type === 'Log') {
      console.log(`[${effect.level}] ${effect.message}`);
    } else if (effect.type === 'CallTool') {
      console.log(`[Tool] Invoking ${effect.name}`);
    }
  }

  console.log("=== End of Execution ===");
}

start().catch(console.error);
