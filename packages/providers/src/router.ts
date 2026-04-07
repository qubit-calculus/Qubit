import type { ModelInfo } from '@qubit/core'
import type { ModelRegistry } from './registry.js'

// ─── Smart Model Router ───────────────────────────────────────────────────────
// Routes queries to the appropriate model based on configurable rules.
// Inspired by PicoClaw's model routing system.

export type RoutingRuleType =
  | 'simple'     // simple queries → lightweight model
  | 'complex'    // complex queries → powerful model
  | 'vision'     // vision queries → vision-capable model
  | 'coding'     // coding queries → code-focused model
  | 'default'    // fallback

export interface RoutingRule {
  type: RoutingRuleType
  modelId: string
  /** Keywords that trigger this rule (case-insensitive) */
  keywords?: string[]
  /** Minimum estimated token count to trigger this rule */
  minTokens?: number
  /** Whether the query contains images */
  hasImages?: boolean
}

export interface RoutingRequest {
  query: string
  hasImages?: boolean
  estimatedTokens?: number
  explicitModelId?: string
}

export class ModelRouter {
  constructor(
    private readonly registry: ModelRegistry,
    private readonly rules: RoutingRule[] = [],
    private readonly defaultModelId = 'claude-sonnet-4-6',
  ) {}

  /** Pick the best model for a given request */
  route(req: RoutingRequest): ModelInfo {
    // Explicit override always wins
    if (req.explicitModelId) {
      const m = this.registry.get(req.explicitModelId)
      if (m) return m
    }

    // Vision requirement
    if (req.hasImages) {
      const visionModel = this.rules.find((r) => r.hasImages && r.type === 'vision')
      if (visionModel) {
        const m = this.registry.get(visionModel.modelId)
        if (m) return m
      }
    }

    // Keyword matching
    const queryLower = req.query.toLowerCase()
    for (const rule of this.rules) {
      if (rule.keywords?.some((kw) => queryLower.includes(kw.toLowerCase()))) {
        const m = this.registry.get(rule.modelId)
        if (m) return m
      }
    }

    // Token-based routing (large queries → more powerful model)
    if (req.estimatedTokens && req.estimatedTokens > 4000) {
      const complexRule = this.rules.find((r) => r.type === 'complex')
      if (complexRule) {
        const m = this.registry.get(complexRule.modelId)
        if (m) return m
      }
    }

    // Default
    return this.registry.get(this.defaultModelId)
      ?? this.registry.list()[0]!
  }

  /** Return default routing rules */
  static defaultRules(): RoutingRule[] {
    return [
      { type: 'complex', modelId: 'claude-opus-4-6', minTokens: 4000 },
      { type: 'simple', modelId: 'claude-haiku-4-6', keywords: ['what is', 'define', 'explain briefly'] },
      { type: 'vision', modelId: 'claude-sonnet-4-6', hasImages: true },
      { type: 'coding', modelId: 'claude-sonnet-4-6', keywords: ['code', 'debug', 'fix', 'implement', 'function'] },
    ]
  }
}
