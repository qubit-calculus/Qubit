import type { ModelInfo } from '@qubit/core'

// ─── Provider Registry ────────────────────────────────────────────────────────
// Lists all 30+ supported LLM providers and their available models.
// Inspired by PicoClaw's provider pattern.

export interface ProviderConfig {
  name: string
  protocol: string
  apiBase?: string
  apiKey?: string
  requiresApiKey: boolean
}

// Built-in model definitions (extendable via config)
export const BUILTIN_MODELS: ModelInfo[] = [
  // ── Anthropic ─────────────────────────────────────────────────────────────
  { id: 'claude-opus-4-6', provider: 'anthropic', name: 'Claude Opus 4.6', contextWindow: 200_000, maxOutput: 32_768, supportsVision: true, supportsThinking: true, costPerInputToken: 0.000015, costPerOutputToken: 0.000075 },
  { id: 'claude-sonnet-4-6', provider: 'anthropic', name: 'Claude Sonnet 4.6', contextWindow: 200_000, maxOutput: 32_768, supportsVision: true, supportsThinking: true, costPerInputToken: 0.000003, costPerOutputToken: 0.000015 },
  { id: 'claude-haiku-4-6', provider: 'anthropic', name: 'Claude Haiku 4.6', contextWindow: 200_000, maxOutput: 16_384, supportsVision: true, costPerInputToken: 0.00000025, costPerOutputToken: 0.00000125 },

  // ── OpenAI ────────────────────────────────────────────────────────────────
  { id: 'gpt-5.4', provider: 'openai', name: 'GPT-5.4', contextWindow: 512_000, maxOutput: 32_768, supportsVision: true, supportsThinking: true, costPerInputToken: 0.000010, costPerOutputToken: 0.000040 },
  { id: 'gpt-4o', provider: 'openai', name: 'GPT-4o', contextWindow: 128_000, maxOutput: 16_384, supportsVision: true, costPerInputToken: 0.0000025, costPerOutputToken: 0.00001 },
  { id: 'gpt-4o-mini', provider: 'openai', name: 'GPT-4o mini', contextWindow: 128_000, maxOutput: 16_384, supportsVision: true, costPerInputToken: 0.00000015, costPerOutputToken: 0.0000006 },
  { id: 'o3', provider: 'openai', name: 'o3', contextWindow: 200_000, maxOutput: 100_000, supportsThinking: true, costPerInputToken: 0.000010, costPerOutputToken: 0.00004 },

  // ── Google ────────────────────────────────────────────────────────────────
  { id: 'gemini-3-flash', provider: 'google', name: 'Gemini 3 Flash', contextWindow: 1_000_000, maxOutput: 8_192, supportsVision: true, costPerInputToken: 0, costPerOutputToken: 0 },
  { id: 'gemini-2.5-pro', provider: 'google', name: 'Gemini 2.5 Pro', contextWindow: 2_000_000, maxOutput: 65_536, supportsVision: true, supportsThinking: true, costPerInputToken: 0.00000125, costPerOutputToken: 0.000010 },

  // ── DeepSeek ──────────────────────────────────────────────────────────────
  { id: 'deepseek-v3', provider: 'deepseek', name: 'DeepSeek V3', contextWindow: 64_000, maxOutput: 8_192, costPerInputToken: 0.00000027, costPerOutputToken: 0.0000011 },
  { id: 'deepseek-r1', provider: 'deepseek', name: 'DeepSeek R1', contextWindow: 64_000, maxOutput: 8_192, supportsThinking: true, costPerInputToken: 0.00000055, costPerOutputToken: 0.00000219 },

  // ── Qwen ──────────────────────────────────────────────────────────────────
  { id: 'qwen3-235b-a22b', provider: 'qwen', name: 'Qwen3 235B', contextWindow: 131_072, maxOutput: 32_768, supportsThinking: true, costPerInputToken: 0.00000022, costPerOutputToken: 0.00000088 },
  { id: 'qwen-max', provider: 'qwen', name: 'Qwen Max', contextWindow: 32_768, maxOutput: 8_192, costPerInputToken: 0.0000016, costPerOutputToken: 0.0000016 },

  // ── Mistral ───────────────────────────────────────────────────────────────
  { id: 'mistral-large-latest', provider: 'mistral', name: 'Mistral Large', contextWindow: 128_000, maxOutput: 8_192, costPerInputToken: 0.000002, costPerOutputToken: 0.000006 },

  // ── Groq (fast inference) ─────────────────────────────────────────────────
  { id: 'llama-4-maverick-17b', provider: 'groq', name: 'Llama 4 Maverick', contextWindow: 131_072, maxOutput: 8_192, costPerInputToken: 0, costPerOutputToken: 0 },

  // ── Ollama (local) ────────────────────────────────────────────────────────
  { id: 'llama3.1:8b', provider: 'ollama', name: 'Llama 3.1 8B (local)', contextWindow: 131_072, maxOutput: 8_192, costPerInputToken: 0, costPerOutputToken: 0 },
  { id: 'mistral:7b', provider: 'ollama', name: 'Mistral 7B (local)', contextWindow: 32_768, maxOutput: 8_192, costPerInputToken: 0, costPerOutputToken: 0 },
]

export class ModelRegistry {
  private readonly models = new Map<string, ModelInfo>()

  constructor(initial: ModelInfo[] = BUILTIN_MODELS) {
    for (const m of initial) this.models.set(m.id, m)
  }

  add(model: ModelInfo): void {
    this.models.set(model.id, model)
  }

  get(id: string): ModelInfo | undefined {
    return this.models.get(id)
  }

  list(): ModelInfo[] {
    return [...this.models.values()]
  }

  byProvider(provider: string): ModelInfo[] {
    return this.list().filter((m) => m.provider === provider)
  }
}

export const defaultModelRegistry = new ModelRegistry()
