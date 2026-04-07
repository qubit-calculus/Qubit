/**
 * Toolset registry — TypeScript port of
 * srcodes/hermes-agent/toolsets.py
 *
 * Groups tools into named toolsets for scenario-specific tool selection.
 * Supports composition via `includes` and recursive resolution.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export interface ToolsetDef {
  description: string
  tools: string[]
  includes: string[]
}

// ── Core tool list ───────────────────────────────────────────────────────────

export const QUBIT_CORE_TOOLS: readonly string[] = [
  // Web
  'web_search', 'web_extract',
  // Terminal + process
  'terminal', 'process',
  // File manipulation
  'read_file', 'write_file', 'patch', 'search_files',
  // Vision + image generation
  'vision_analyze', 'image_generate',
  // MoA
  'mixture_of_agents',
  // Skills
  'skills_list', 'skill_view', 'skill_manage',
  // Browser automation
  'browser_navigate', 'browser_snapshot', 'browser_click',
  'browser_type', 'browser_scroll', 'browser_back',
  'browser_press', 'browser_close', 'browser_get_images',
  'browser_vision', 'browser_console',
  // TTS
  'text_to_speech',
  // Planning & memory
  'todo', 'memory',
  // Session history
  'session_search',
  // Clarify
  'clarify',
  // Code execution + delegation
  'execute_code', 'delegate_task',
  // Cron
  'cronjob',
  // Cross-platform messaging
  'send_message',
  // Home Assistant
  'ha_list_entities', 'ha_get_state', 'ha_list_services', 'ha_call_service',
]

// ── Built-in toolsets ────────────────────────────────────────────────────────

const TOOLSETS: Record<string, ToolsetDef> = {
  web: {
    description: 'Web research and content extraction tools',
    tools: ['web_search', 'web_extract'],
    includes: [],
  },
  search: {
    description: 'Web search only (no content extraction)',
    tools: ['web_search'],
    includes: [],
  },
  vision: {
    description: 'Image analysis and vision tools',
    tools: ['vision_analyze'],
    includes: [],
  },
  image_gen: {
    description: 'Creative generation tools (images)',
    tools: ['image_generate'],
    includes: [],
  },
  terminal: {
    description: 'Terminal/command execution and process management',
    tools: ['terminal', 'process'],
    includes: [],
  },
  moa: {
    description: 'Advanced reasoning via mixture of agents',
    tools: ['mixture_of_agents'],
    includes: [],
  },
  skills: {
    description: 'Skill discovery, viewing, and management',
    tools: ['skills_list', 'skill_view', 'skill_manage'],
    includes: [],
  },
  browser: {
    description: 'Browser automation with web search for URL discovery',
    tools: [
      'browser_navigate', 'browser_snapshot', 'browser_click',
      'browser_type', 'browser_scroll', 'browser_back',
      'browser_press', 'browser_close', 'browser_get_images',
      'browser_vision', 'browser_console', 'web_search',
    ],
    includes: [],
  },
  cronjob: {
    description: 'Scheduled task management',
    tools: ['cronjob'],
    includes: [],
  },
  messaging: {
    description: 'Cross-platform messaging',
    tools: ['send_message'],
    includes: [],
  },
  file: {
    description: 'File manipulation: read, write, patch, search',
    tools: ['read_file', 'write_file', 'patch', 'search_files'],
    includes: [],
  },
  tts: {
    description: 'Text-to-speech synthesis',
    tools: ['text_to_speech'],
    includes: [],
  },
  todo: {
    description: 'Task planning and tracking',
    tools: ['todo'],
    includes: [],
  },
  memory: {
    description: 'Persistent memory across sessions',
    tools: ['memory'],
    includes: [],
  },
  session_search: {
    description: 'Search and recall past conversations',
    tools: ['session_search'],
    includes: [],
  },
  clarify: {
    description: 'Ask clarifying questions',
    tools: ['clarify'],
    includes: [],
  },
  code_execution: {
    description: 'Run scripts programmatically',
    tools: ['execute_code'],
    includes: [],
  },
  delegation: {
    description: 'Spawn subagents for complex subtasks',
    tools: ['delegate_task'],
    includes: [],
  },
  homeassistant: {
    description: 'Home Assistant smart home control',
    tools: ['ha_list_entities', 'ha_get_state', 'ha_list_services', 'ha_call_service'],
    includes: [],
  },

  // ── Scenario toolsets ──────────────────────────────────────────────────

  debugging: {
    description: 'Debugging and troubleshooting toolkit',
    tools: ['terminal', 'process'],
    includes: ['web', 'file'],
  },
  safe: {
    description: 'Safe toolkit without terminal access',
    tools: ['mixture_of_agents'],
    includes: ['web', 'vision', 'image_gen'],
  },
  development: {
    description: 'Full development environment',
    tools: [],
    includes: ['terminal', 'file', 'web', 'moa', 'browser', 'skills'],
  },

  // ── Platform toolsets ──────────────────────────────────────────────────

  'qubit-cli': {
    description: 'Full interactive CLI toolset',
    tools: [...QUBIT_CORE_TOOLS],
    includes: [],
  },
  'qubit-acp': {
    description: 'Editor integration — coding-focused without messaging/audio/clarify',
    tools: [
      'web_search', 'web_extract', 'terminal', 'process',
      'read_file', 'write_file', 'patch', 'search_files',
      'vision_analyze', 'skills_list', 'skill_view', 'skill_manage',
      'browser_navigate', 'browser_snapshot', 'browser_click',
      'browser_type', 'browser_scroll', 'browser_back',
      'browser_press', 'browser_close', 'browser_get_images',
      'browser_vision', 'browser_console',
      'todo', 'memory', 'session_search',
      'execute_code', 'delegate_task',
    ],
    includes: [],
  },
  'qubit-gateway': {
    description: 'Gateway toolset — union of all messaging platform tools',
    tools: [...QUBIT_CORE_TOOLS],
    includes: [],
  },
}

// ── API ──────────────────────────────────────────────────────────────────────

/**
 * Get a toolset definition by name.
 */
export function getToolset(name: string): ToolsetDef | undefined {
  return TOOLSETS[name]
}

/**
 * Recursively resolve a toolset to get all unique tool names.
 * Handles composition via `includes` with cycle detection.
 */
export function resolveToolset(name: string, visited?: Set<string>): string[] {
  const seen = visited ?? new Set<string>()

  // "all" / "*" → union of all toolset tools
  if (name === 'all' || name === '*') {
    const allTools = new Set<string>()
    for (const tsName of getToolsetNames()) {
      for (const t of resolveToolset(tsName, new Set())) {
        allTools.add(t)
      }
    }
    return [...allTools]
  }

  if (seen.has(name)) return [] // Cycle detection
  seen.add(name)

  const toolset = TOOLSETS[name]
  if (!toolset) return []

  const tools = new Set(toolset.tools)

  for (const inc of toolset.includes) {
    for (const t of resolveToolset(inc, seen)) {
      tools.add(t)
    }
  }

  return [...tools]
}

/**
 * List all registered toolset names.
 */
export function getToolsetNames(): string[] {
  return Object.keys(TOOLSETS)
}

/**
 * Register a custom toolset at runtime.
 */
export function registerToolset(name: string, def: ToolsetDef): void {
  TOOLSETS[name] = def
}

/**
 * Check if a tool name is in a resolved toolset.
 */
export function isToolInToolset(toolName: string, toolsetName: string): boolean {
  return resolveToolset(toolsetName).includes(toolName)
}
