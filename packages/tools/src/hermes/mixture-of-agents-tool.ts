/**
 * Mixture-of-Agents (MoA) Tool — Multi-model collaborative reasoning.
 *
 * Ported from srcodes/hermes-agent/tools/mixture_of_agents_tool.py.
 * Reference models generate diverse responses in parallel,
 * then an aggregator model synthesizes them into a high-quality answer.
 *
 * Based on: "Mixture-of-Agents Enhances LLM Capabilities" (arXiv:2406.04692v1)
 */

import { z } from 'zod'
import { BaseTool } from '@qubit/core'
import type { ToolResult, ToolExecutionContext } from '@qubit/core'
import { DebugSession } from './debug-helpers.js'

// ── Configuration ───────────────────────────────────────────────────────

const DEFAULT_REFERENCE_MODELS = [
  'anthropic/claude-opus-4.6',
  'google/gemini-3-pro-preview',
  'openai/gpt-5.4-pro',
  'deepseek/deepseek-v3.2',
]

const DEFAULT_AGGREGATOR_MODEL = 'anthropic/claude-opus-4.6'
const REFERENCE_TEMPERATURE = 0.6
const AGGREGATOR_TEMPERATURE = 0.4
const MIN_SUCCESSFUL_REFERENCES = 1

const AGGREGATOR_SYSTEM_PROMPT = `You have been provided with a set of responses from various open-source models to the latest user query. Your task is to synthesize these responses into a single, high-quality response. It is crucial to critically evaluate the information provided in these responses, recognizing that some of it may be biased or incorrect. Your response should not simply replicate the given answers but should offer a refined, accurate, and comprehensive reply to the instruction. Ensure your response is well-structured, coherent, and adheres to the highest standards of accuracy and reliability.

Responses from models:`

// ── Types ───────────────────────────────────────────────────────────────

export type QueryModelFn = (opts: {
  model: string
  messages: Array<{ role: string; content: string }>
  temperature: number
  maxTokens?: number
}) => Promise<string>

const _debug = new DebugSession('moa_tools', { envVar: 'MOA_TOOLS_DEBUG' })

// ── Tool ────────────────────────────────────────────────────────────────

const moaSchema = z.object({
  user_prompt: z.string().describe('The complex query the MoA ensemble should tackle'),
  system_prompt: z.string().optional()
    .describe('Optional system prompt override for the aggregator'),
  reference_models: z.array(z.string()).optional()
    .describe('Override the default reference model list'),
  aggregator_model: z.string().optional()
    .describe('Override the aggregator model'),
})

export class MixtureOfAgentsTool extends BaseTool<typeof moaSchema> {
  readonly name = 'mixture_of_agents'
  readonly description = `Process extremely complex queries using Mixture-of-Agents.
Multiple frontier models generate diverse responses in parallel, then an aggregator synthesizes them.
Use for: complex reasoning, mathematics, coding architecture, multi-step analysis.`
  readonly inputSchema = moaSchema
  readonly permission = 'default' as const

  /** Injected: call an LLM via model router */
  onQueryModel?: QueryModelFn

  async execute(input: z.infer<typeof moaSchema>, _ctx: ToolExecutionContext): Promise<ToolResult> {
    if (!this.onQueryModel) return this.err('No model query function connected')

    const refModels = input.reference_models ?? DEFAULT_REFERENCE_MODELS
    const aggModel = input.aggregator_model ?? DEFAULT_AGGREGATOR_MODEL

    // Phase 1: Query reference models in parallel
    this.reportProgress('Querying reference models...')
    _debug.logCall('reference_start', { models: refModels, prompt_length: input.user_prompt.length })

    const refResults = await Promise.allSettled(
      refModels.map(model =>
        this.onQueryModel!({
          model,
          messages: [{ role: 'user', content: input.user_prompt }],
          temperature: REFERENCE_TEMPERATURE,
        })
      )
    )

    const successful: Array<{ model: string; response: string }> = []
    const failed: string[] = []

    for (let i = 0; i < refResults.length; i++) {
      const result = refResults[i]
      if (result.status === 'fulfilled' && result.value) {
        successful.push({ model: refModels[i], response: result.value })
      } else {
        failed.push(refModels[i])
      }
    }

    _debug.logCall('reference_complete', {
      successful: successful.length,
      failed: failed.length,
      failed_models: failed,
    })

    if (successful.length < MIN_SUCCESSFUL_REFERENCES) {
      return this.err(`Only ${successful.length} reference model(s) succeeded (need ${MIN_SUCCESSFUL_REFERENCES}). Failed: ${failed.join(', ')}`)
    }

    // Phase 2: Aggregate
    this.reportProgress('Aggregating responses...')

    const responsesText = successful
      .map((r, i) => `${i + 1}. ${r.response}`)
      .join('\n')

    const aggSystemPrompt = (input.system_prompt ?? AGGREGATOR_SYSTEM_PROMPT) + '\n' + responsesText

    try {
      const aggregated = await this.onQueryModel({
        model: aggModel,
        messages: [
          { role: 'system', content: aggSystemPrompt },
          { role: 'user', content: input.user_prompt },
        ],
        temperature: AGGREGATOR_TEMPERATURE,
      })

      _debug.logCall('aggregation_complete', {
        aggregator: aggModel,
        output_length: aggregated.length,
      })
      _debug.save()

      return this.ok(aggregated)
    } catch (err) {
      return this.err(`Aggregation failed: ${String(err)}`)
    }
  }
}
