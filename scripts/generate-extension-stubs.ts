#!/usr/bin/env bun
/**
 * Generate extension stubs for all 92 OpenClaw extensions.
 * Creates: extensions/{id}/index.ts + extensions/{id}/qubit.plugin.json
 *
 * Run: bun scripts/generate-extension-stubs.ts
 */

import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..')
const EXT_DIR = join(ROOT, 'extensions')

// ── Extension Catalog ────────────────────────────────────────────────────────

interface ExtDef {
  id: string
  name: string
  description: string
  kind: 'provider' | 'channel' | 'search' | 'media' | 'memory' | 'speech' | 'transcription' | 'infra' | 'tool'
  providers?: string[]
  channels?: string[]
  enabledByDefault?: boolean
  envVars?: Record<string, string[]>
  contracts?: Record<string, string[]>
  modelPrefixes?: string[]
}

const EXTENSIONS: ExtDef[] = [
  // ── Providers (33) ──────────────────────────────────────────────────────
  { id: 'anthropic', name: 'Anthropic Provider', description: 'Claude models via Anthropic API', kind: 'provider', providers: ['anthropic'], enabledByDefault: true, envVars: { anthropic: ['ANTHROPIC_API_KEY'] }, modelPrefixes: ['claude-'], contracts: { mediaUnderstandingProviders: ['anthropic'] } },
  { id: 'anthropic-vertex', name: 'Anthropic Vertex', description: 'Claude models via Google Vertex AI', kind: 'provider', providers: ['anthropic-vertex'], envVars: { 'anthropic-vertex': ['GOOGLE_APPLICATION_CREDENTIALS'] }, modelPrefixes: ['claude-'] },
  { id: 'openai', name: 'OpenAI Provider', description: 'GPT and o-series models via OpenAI API', kind: 'provider', providers: ['openai'], enabledByDefault: true, envVars: { openai: ['OPENAI_API_KEY'] }, modelPrefixes: ['gpt-', 'o1-', 'o3-', 'o4-'], contracts: { mediaUnderstandingProviders: ['openai'] } },
  { id: 'google', name: 'Google Provider', description: 'Gemini models via Google AI', kind: 'provider', providers: ['google'], enabledByDefault: true, envVars: { google: ['GOOGLE_API_KEY', 'GOOGLE_GENERATIVE_AI_API_KEY'] }, modelPrefixes: ['gemini-'], contracts: { mediaUnderstandingProviders: ['google'] } },
  { id: 'mistral', name: 'Mistral Provider', description: 'Mistral and Codestral models', kind: 'provider', providers: ['mistral'], envVars: { mistral: ['MISTRAL_API_KEY'] }, modelPrefixes: ['mistral-', 'codestral-'] },
  { id: 'groq', name: 'Groq Provider', description: 'Fast inference via Groq', kind: 'provider', providers: ['groq'], envVars: { groq: ['GROQ_API_KEY'] } },
  { id: 'deepseek', name: 'DeepSeek Provider', description: 'DeepSeek models', kind: 'provider', providers: ['deepseek'], envVars: { deepseek: ['DEEPSEEK_API_KEY'] }, modelPrefixes: ['deepseek-'] },
  { id: 'ollama', name: 'Ollama Provider', description: 'Local models via Ollama', kind: 'provider', providers: ['ollama'], enabledByDefault: true },
  { id: 'fireworks', name: 'Fireworks Provider', description: 'Fireworks AI inference', kind: 'provider', providers: ['fireworks'], envVars: { fireworks: ['FIREWORKS_API_KEY'] } },
  { id: 'together', name: 'Together Provider', description: 'Together AI inference', kind: 'provider', providers: ['together'], envVars: { together: ['TOGETHER_API_KEY'] } },
  { id: 'huggingface', name: 'Hugging Face Provider', description: 'Hugging Face Inference API', kind: 'provider', providers: ['huggingface'], envVars: { huggingface: ['HUGGINGFACE_API_KEY', 'HF_TOKEN'] } },
  { id: 'openrouter', name: 'OpenRouter Provider', description: 'Multi-model routing via OpenRouter', kind: 'provider', providers: ['openrouter'], envVars: { openrouter: ['OPENROUTER_API_KEY'] } },
  { id: 'litellm', name: 'LiteLLM Provider', description: 'LiteLLM proxy gateway', kind: 'provider', providers: ['litellm'] },
  { id: 'qianfan', name: 'Qianfan Provider', description: 'Baidu Qianfan models', kind: 'provider', providers: ['qianfan'], envVars: { qianfan: ['QIANFAN_ACCESS_KEY', 'QIANFAN_SECRET_KEY'] } },
  { id: 'qwen', name: 'Qwen Provider', description: 'Alibaba Qwen models', kind: 'provider', providers: ['qwen'], envVars: { qwen: ['DASHSCOPE_API_KEY'] }, modelPrefixes: ['qwen-'] },
  { id: 'moonshot', name: 'Moonshot Provider', description: 'Moonshot AI models', kind: 'provider', providers: ['moonshot'], envVars: { moonshot: ['MOONSHOT_API_KEY'] } },
  { id: 'kimi-coding', name: 'Kimi Coding Provider', description: 'Kimi coding models', kind: 'provider', providers: ['kimi-coding'], envVars: { 'kimi-coding': ['KIMI_API_KEY'] } },
  { id: 'minimax', name: 'MiniMax Provider', description: 'MiniMax models', kind: 'provider', providers: ['minimax'], envVars: { minimax: ['MINIMAX_API_KEY'] } },
  { id: 'stepfun', name: 'StepFun Provider', description: 'StepFun AI models', kind: 'provider', providers: ['stepfun'], envVars: { stepfun: ['STEPFUN_API_KEY'] } },
  { id: 'byteplus', name: 'BytePlus Provider', description: 'BytePlus/Doubao models', kind: 'provider', providers: ['byteplus'], envVars: { byteplus: ['ARK_API_KEY'] } },
  { id: 'volcengine', name: 'Volcengine Provider', description: 'Volcengine models', kind: 'provider', providers: ['volcengine'], envVars: { volcengine: ['ARK_API_KEY'] } },
  { id: 'xai', name: 'xAI Provider', description: 'Grok models via xAI', kind: 'provider', providers: ['xai'], envVars: { xai: ['XAI_API_KEY'] }, modelPrefixes: ['grok-'] },
  { id: 'perplexity', name: 'Perplexity Provider', description: 'Perplexity AI search models', kind: 'provider', providers: ['perplexity'], envVars: { perplexity: ['PERPLEXITY_API_KEY'] } },
  { id: 'kilocode', name: 'Kilocode Provider', description: 'Kilocode models', kind: 'provider', providers: ['kilocode'] },
  { id: 'open-prose', name: 'Open Prose Provider', description: 'Open Prose models', kind: 'provider', providers: ['open-prose'] },
  { id: 'zai', name: 'ZAI Provider', description: 'ZAI inference', kind: 'provider', providers: ['zai'], envVars: { zai: ['ZAI_API_KEY'] } },
  { id: 'vercel-ai-gateway', name: 'Vercel AI Gateway', description: 'Vercel AI Gateway proxy', kind: 'provider', providers: ['vercel-ai-gateway'] },
  { id: 'cloudflare-ai-gateway', name: 'Cloudflare AI Gateway', description: 'Cloudflare AI Gateway proxy', kind: 'provider', providers: ['cloudflare-ai-gateway'] },
  { id: 'amazon-bedrock', name: 'Amazon Bedrock', description: 'AWS Bedrock models', kind: 'provider', providers: ['amazon-bedrock'], envVars: { 'amazon-bedrock': ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_REGION'] } },
  { id: 'sglang', name: 'SGLang Provider', description: 'SGLang local inference', kind: 'provider', providers: ['sglang'] },
  { id: 'vllm', name: 'vLLM Provider', description: 'vLLM inference server', kind: 'provider', providers: ['vllm'] },
  { id: 'llm-task', name: 'LLM Task Provider', description: 'Task-oriented LLM routing', kind: 'provider', providers: ['llm-task'] },
  { id: 'lobster', name: 'Lobster Provider', description: 'Lobster AI models', kind: 'provider', providers: ['lobster'], envVars: { lobster: ['LOBSTER_API_KEY'] } },
  { id: 'microsoft', name: 'Microsoft Provider', description: 'Azure OpenAI models', kind: 'provider', providers: ['microsoft'], envVars: { microsoft: ['AZURE_OPENAI_API_KEY'] } },
  { id: 'microsoft-foundry', name: 'Microsoft Foundry', description: 'Azure AI Foundry models', kind: 'provider', providers: ['microsoft-foundry'] },
  { id: 'nvidia', name: 'NVIDIA Provider', description: 'NVIDIA NIM inference', kind: 'provider', providers: ['nvidia'], envVars: { nvidia: ['NVIDIA_API_KEY'] } },
  { id: 'venice', name: 'Venice Provider', description: 'Venice AI models', kind: 'provider', providers: ['venice'], envVars: { venice: ['VENICE_API_KEY'] } },

  // ── Channels (22) ──────────────────────────────────────────────────────
  { id: 'telegram', name: 'Telegram', description: 'Telegram messaging channel', kind: 'channel', channels: ['telegram'] },
  { id: 'slack', name: 'Slack', description: 'Slack workspace channel', kind: 'channel', channels: ['slack'] },
  { id: 'discord', name: 'Discord', description: 'Discord server channel', kind: 'channel', channels: ['discord'] },
  { id: 'whatsapp', name: 'WhatsApp', description: 'WhatsApp Business API channel', kind: 'channel', channels: ['whatsapp'] },
  { id: 'signal', name: 'Signal', description: 'Signal messenger channel', kind: 'channel', channels: ['signal'] },
  { id: 'matrix', name: 'Matrix', description: 'Matrix/Element channel', kind: 'channel', channels: ['matrix'] },
  { id: 'imessage', name: 'iMessage', description: 'Apple iMessage channel', kind: 'channel', channels: ['imessage'] },
  { id: 'msteams', name: 'MS Teams', description: 'Microsoft Teams channel', kind: 'channel', channels: ['msteams'] },
  { id: 'googlechat', name: 'Google Chat', description: 'Google Chat channel', kind: 'channel', channels: ['googlechat'] },
  { id: 'line', name: 'LINE', description: 'LINE messaging channel', kind: 'channel', channels: ['line'] },
  { id: 'feishu', name: 'Feishu/Lark', description: 'Feishu/Lark channel', kind: 'channel', channels: ['feishu'] },
  { id: 'zalo', name: 'Zalo OA', description: 'Zalo Official Account channel', kind: 'channel', channels: ['zalo'] },
  { id: 'zalouser', name: 'Zalo User', description: 'Zalo user-mode channel', kind: 'channel', channels: ['zalouser'] },
  { id: 'irc', name: 'IRC', description: 'IRC channel', kind: 'channel', channels: ['irc'] },
  { id: 'mattermost', name: 'Mattermost', description: 'Mattermost channel', kind: 'channel', channels: ['mattermost'] },
  { id: 'nextcloud-talk', name: 'Nextcloud Talk', description: 'Nextcloud Talk channel', kind: 'channel', channels: ['nextcloud-talk'] },
  { id: 'tlon', name: 'Tlon', description: 'Tlon/Urbit channel', kind: 'channel', channels: ['tlon'] },
  { id: 'synology-chat', name: 'Synology Chat', description: 'Synology Chat channel', kind: 'channel', channels: ['synology-chat'] },
  { id: 'qqbot', name: 'QQ Bot', description: 'QQ Bot channel', kind: 'channel', channels: ['qqbot'] },
  { id: 'nostr', name: 'Nostr', description: 'Nostr protocol channel', kind: 'channel', channels: ['nostr'] },
  { id: 'twitch', name: 'Twitch', description: 'Twitch chat channel', kind: 'channel', channels: ['twitch'] },
  { id: 'bluebubbles', name: 'BlueBubbles', description: 'BlueBubbles iMessage bridge', kind: 'channel', channels: ['bluebubbles'] },

  // ── Search (5) ─────────────────────────────────────────────────────────
  { id: 'brave', name: 'Brave Search', description: 'Brave web search provider', kind: 'search', envVars: { brave: ['BRAVE_API_KEY'] }, contracts: { webSearchProviders: ['brave'] } },
  { id: 'duckduckgo', name: 'DuckDuckGo', description: 'DuckDuckGo web search provider', kind: 'search', contracts: { webSearchProviders: ['duckduckgo'] } },
  { id: 'exa', name: 'Exa Search', description: 'Exa neural search provider', kind: 'search', envVars: { exa: ['EXA_API_KEY'] }, contracts: { webSearchProviders: ['exa'] } },
  { id: 'tavily', name: 'Tavily Search', description: 'Tavily AI search provider', kind: 'search', envVars: { tavily: ['TAVILY_API_KEY'] }, contracts: { webSearchProviders: ['tavily'] } },
  { id: 'searxng', name: 'SearXNG', description: 'Self-hosted SearXNG metasearch', kind: 'search', contracts: { webSearchProviders: ['searxng'] } },

  // ── Media / AI Core (8) ────────────────────────────────────────────────
  { id: 'image-generation-core', name: 'Image Generation', description: 'Core image generation tool', kind: 'media' },
  { id: 'video-generation-core', name: 'Video Generation', description: 'Core video generation tool', kind: 'media' },
  { id: 'media-understanding-core', name: 'Media Understanding', description: 'Vision and media analysis', kind: 'media' },
  { id: 'speech-core', name: 'Speech Core', description: 'Text-to-speech and speech-to-text', kind: 'speech', contracts: { speechProviders: ['speech-core'] } },
  { id: 'talk-voice', name: 'Talk Voice', description: 'Voice call handling', kind: 'speech' },
  { id: 'voice-call', name: 'Voice Call', description: 'Voice call infrastructure', kind: 'speech' },
  { id: 'deepgram', name: 'Deepgram', description: 'Deepgram speech-to-text', kind: 'transcription', envVars: { deepgram: ['DEEPGRAM_API_KEY'] }, contracts: { transcriptionProviders: ['deepgram'] } },
  { id: 'elevenlabs', name: 'ElevenLabs', description: 'ElevenLabs text-to-speech', kind: 'speech', envVars: { elevenlabs: ['ELEVENLABS_API_KEY'] }, contracts: { speechProviders: ['elevenlabs'] } },

  // ── Memory (2) ─────────────────────────────────────────────────────────
  { id: 'memory-core', name: 'Memory Core', description: 'File-backed memory search and CLI', kind: 'memory' },
  { id: 'memory-lancedb', name: 'Memory LanceDB', description: 'LanceDB vector memory backend', kind: 'memory' },

  // ── Infrastructure / Other (14) ────────────────────────────────────────
  { id: 'diffs', name: 'Diffs', description: 'Read-only diff viewer and renderer', kind: 'tool' },
  { id: 'device-pair', name: 'Device Pair', description: 'Device pairing and OTP management', kind: 'infra' },
  { id: 'diagnostics-otel', name: 'Diagnostics OTel', description: 'OpenTelemetry diagnostics', kind: 'infra' },
  { id: 'thread-ownership', name: 'Thread Ownership', description: 'Thread ownership and routing', kind: 'infra' },
  { id: 'opencode', name: 'OpenCode', description: 'OpenCode integration', kind: 'tool' },
  { id: 'opencode-go', name: 'OpenCode Go', description: 'OpenCode Go backend', kind: 'tool' },
  { id: 'browser', name: 'Browser', description: 'Browser automation tool', kind: 'tool' },
  { id: 'phone-control', name: 'Phone Control', description: 'Phone remote control', kind: 'tool' },
  { id: 'xiaomi', name: 'Xiaomi', description: 'Xiaomi smart home integration', kind: 'tool' },
  { id: 'shared', name: 'Shared', description: 'Shared extension utilities', kind: 'infra' },
  { id: 'acpx', name: 'ACPX', description: 'Agent Communication Protocol extensions', kind: 'infra' },
  { id: 'copilot-proxy', name: 'Copilot Proxy', description: 'GitHub Copilot token proxy', kind: 'provider', providers: ['copilot-proxy'] },
  { id: 'github-copilot', name: 'GitHub Copilot', description: 'GitHub Copilot provider', kind: 'provider', providers: ['github-copilot'] },
  { id: 'firecrawl', name: 'Firecrawl', description: 'Firecrawl web scraping', kind: 'tool', envVars: { firecrawl: ['FIRECRAWL_API_KEY'] } },
  { id: 'fal', name: 'FAL', description: 'FAL.ai inference', kind: 'provider', providers: ['fal'], envVars: { fal: ['FAL_KEY'] } },
  { id: 'synthetic', name: 'Synthetic', description: 'Synthetic data generation', kind: 'tool' },
  { id: 'openshell', name: 'OpenShell', description: 'Remote shell access', kind: 'tool' },
  { id: 'chutes', name: 'Chutes', description: 'Chutes AI inference', kind: 'provider', providers: ['chutes'], envVars: { chutes: ['CHUTES_API_KEY'] } },
  { id: 'skill-commands', name: 'Skill Commands', description: 'Skill management CLI commands', kind: 'tool' },
]

// ── Generator ────────────────────────────────────────────────────────────────

function generateEntryTs(ext: ExtDef): string {
  if (ext.kind === 'channel') {
    return `/**
 * ${ext.name} — ${ext.description}
 * Stub entry point. Implementation pending.
 */
import { defineChannelPluginEntry } from '@qubit/core/plugin-sdk'
import type { ChannelPlugin } from '@qubit/core/plugin-sdk'

const ${camelCase(ext.id)}Plugin: ChannelPlugin = {
  id: '${ext.channels?.[0] ?? ext.id}',
  label: '${ext.name}',
}

export default defineChannelPluginEntry({
  id: '${ext.id}',
  name: '${ext.name}',
  description: '${ext.description}',
  plugin: ${camelCase(ext.id)}Plugin,
})
`
  }

  return `/**
 * ${ext.name} — ${ext.description}
 * Stub entry point. Implementation pending.
 */
import { definePluginEntry } from '@qubit/core/plugin-sdk'

export default definePluginEntry({
  id: '${ext.id}',
  name: '${ext.name}',
  description: '${ext.description}',${ext.kind !== 'provider' && ext.kind !== 'tool' ? `\n  kind: '${ext.kind}',` : ''}
  register(_api) {
    // TODO: Port from srcodes/openclaw/extensions/${ext.id}/
  },
})
`
}

function generateManifest(ext: ExtDef): Record<string, unknown> {
  const manifest: Record<string, unknown> = {
    id: ext.id,
  }
  if (ext.enabledByDefault) manifest.enabledByDefault = true
  if (ext.providers?.length) manifest.providers = ext.providers
  if (ext.channels?.length) manifest.channels = ext.channels
  if (ext.modelPrefixes?.length) {
    manifest.modelSupport = { modelPrefixes: ext.modelPrefixes }
  }
  if (ext.envVars) manifest.providerAuthEnvVars = ext.envVars
  if (ext.contracts) manifest.contracts = ext.contracts
  manifest.configSchema = { type: 'object', additionalProperties: false, properties: {} }
  return manifest
}

function camelCase(s: string): string {
  return s.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
}

// ── Main ─────────────────────────────────────────────────────────────────────

let created = 0
for (const ext of EXTENSIONS) {
  const dir = join(EXT_DIR, ext.id)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })

  const indexPath = join(dir, 'index.ts')
  if (!existsSync(indexPath)) {
    writeFileSync(indexPath, generateEntryTs(ext))
  }

  const manifestPath = join(dir, 'qubit.plugin.json')
  if (!existsSync(manifestPath)) {
    writeFileSync(manifestPath, JSON.stringify(generateManifest(ext), null, 2) + '\n')
  }

  created++
}

console.log(`Generated ${created} extension stubs in ${EXT_DIR}`)
console.log(`  Providers: ${EXTENSIONS.filter(e => e.kind === 'provider').length}`)
console.log(`  Channels:  ${EXTENSIONS.filter(e => e.kind === 'channel').length}`)
console.log(`  Search:    ${EXTENSIONS.filter(e => e.kind === 'search').length}`)
console.log(`  Media:     ${EXTENSIONS.filter(e => e.kind === 'media').length}`)
console.log(`  Speech:    ${EXTENSIONS.filter(e => e.kind === 'speech').length}`)
console.log(`  Memory:    ${EXTENSIONS.filter(e => e.kind === 'memory').length}`)
console.log(`  Infra:     ${EXTENSIONS.filter(e => e.kind === 'infra').length}`)
console.log(`  Tools:     ${EXTENSIONS.filter(e => e.kind === 'tool').length}`)
