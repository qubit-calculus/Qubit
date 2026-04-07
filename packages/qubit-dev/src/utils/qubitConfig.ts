/**
 * Qubit Provider Configuration
 *
 * Reads ~/.qubit/config.yaml (or QUBIT_CONFIG_PATH) to load provider API keys.
 * Works like OpenClaw / Hermes — you configure your providers once and go.
 *
 * Config format (~/.qubit/config.yaml):
 * ```yaml
 * provider: anthropic          # anthropic | openai | openrouter | ollama | google
 * api_key: sk-ant-...          # your API key
 * model: claude-sonnet-4-6     # default model
 * base_url: https://api.anthropic.com  # optional custom base URL
 * ```
 *
 * Environment variables override config file:
 * - QUBIT_API_KEY or ANTHROPIC_API_KEY
 * - QUBIT_PROVIDER (anthropic, openai, openrouter, ollama, google)
 * - QUBIT_MODEL (default model to use)
 * - QUBIT_BASE_URL (custom API base URL)
 */

import { existsSync, readFileSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'

export type ApiMode = 'anthropic_messages' | 'chat_completions'

export interface QubitProviderConfig {
  provider: string
  apiKey: string | null
  model: string
  baseUrl: string | null
  apiMode: ApiMode
}

// Provider → API wire protocol (same as Hermes PROVIDER_REGISTRY)
const PROVIDER_API_MODES: Record<string, ApiMode> = {
  anthropic: 'anthropic_messages',
  bedrock: 'anthropic_messages',
  vertex: 'anthropic_messages',
  foundry: 'anthropic_messages',
  // Everything else is OpenAI-compatible chat completions
  openai: 'chat_completions',
  ollama: 'chat_completions',
  openrouter: 'chat_completions',
  google: 'chat_completions',
  groq: 'chat_completions',
  deepseek: 'chat_completions',
  mistral: 'chat_completions',
  together: 'chat_completions',
  xai: 'chat_completions',
  fireworks: 'chat_completions',
  lmstudio: 'chat_completions',
  custom: 'chat_completions',
}

const PROVIDER_DEFAULT_MODELS: Record<string, string> = {
  anthropic: 'claude-sonnet-4-6',
  bedrock: 'claude-sonnet-4-6',
  vertex: 'claude-sonnet-4-6',
  foundry: 'claude-sonnet-4-6',
  openai: 'gpt-4o',
  ollama: 'llama3.2:latest',
  openrouter: 'anthropic/claude-sonnet-4-20250514',
  google: 'gemini-2.5-flash',
  groq: 'llama-3.3-70b-versatile',
  deepseek: 'deepseek-chat',
  mistral: 'mistral-large-latest',
  together: 'meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo',
  xai: 'grok-3',
  fireworks: 'accounts/fireworks/models/llama-v3p1-70b-instruct',
  lmstudio: 'local-model',
  custom: 'local-model',
}

let _cached: QubitProviderConfig | null = null

function parseYamlSimple(content: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const colonIdx = trimmed.indexOf(':')
    if (colonIdx === -1) continue
    const key = trimmed.slice(0, colonIdx).trim()
    let value = trimmed.slice(colonIdx + 1).trim()
    // Strip inline comments
    const commentIdx = value.indexOf(' #')
    if (commentIdx !== -1) value = value.slice(0, commentIdx).trim()
    // Strip quotes
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    result[key] = value
  }
  return result
}

export function getQubitConfig(): QubitProviderConfig {
  if (_cached) return _cached

  // Check env vars first (highest priority)
  const envKey = process.env.QUBIT_API_KEY || process.env.ANTHROPIC_API_KEY || null
  const envProvider = process.env.QUBIT_PROVIDER || null
  const envModel = process.env.QUBIT_MODEL || null
  const envBaseUrl = process.env.QUBIT_BASE_URL || null

  // Try config file
  const configPath = process.env.QUBIT_CONFIG_PATH || join(homedir(), '.qubit', 'config.yaml')
  let fileConfig: Record<string, string> = {}

  if (existsSync(configPath)) {
    try {
      const raw = readFileSync(configPath, 'utf-8')
      fileConfig = parseYamlSimple(raw)
    } catch {
      // Ignore read errors
    }
  }

  const provider = envProvider || fileConfig['provider'] || 'anthropic'
  const defaultModel = PROVIDER_DEFAULT_MODELS[provider] || 'claude-sonnet-4-6'

  _cached = {
    provider,
    apiKey: envKey || fileConfig['api_key'] || null,
    model: envModel || fileConfig['model'] || defaultModel,
    baseUrl: envBaseUrl || fileConfig['base_url'] || null,
    apiMode: PROVIDER_API_MODES[provider] || 'chat_completions',
  }

  return _cached
}

/** Reset cached config (for testing) */
export function resetQubitConfig(): void {
  _cached = null
}
