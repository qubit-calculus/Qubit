/**
 * Toolset distributions — TypeScript port of
 * srcodes/hermes-agent/toolset_distributions.py
 *
 * Defines probability distributions for toolset selection during
 * data generation and scenario-specific tool provisioning.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export interface DistributionDef {
  description: string
  /** Toolset name → probability percentage (0-100) */
  toolsets: Record<string, number>
}

// ── Built-in distributions ───────────────────────────────────────────────────

const DISTRIBUTIONS: Record<string, DistributionDef> = {
  default: {
    description: 'All available tools, all the time',
    toolsets: { web: 100, vision: 100, image_gen: 100, terminal: 100, file: 100, moa: 100, browser: 100 },
  },
  image_gen: {
    description: 'Heavy focus on image generation with vision and web support',
    toolsets: { image_gen: 90, vision: 90, web: 55, terminal: 45, moa: 10 },
  },
  research: {
    description: 'Web research with vision analysis and reasoning',
    toolsets: { web: 90, browser: 70, vision: 50, moa: 40, terminal: 10 },
  },
  science: {
    description: 'Scientific research with web, terminal, file, and browser',
    toolsets: { web: 94, terminal: 94, file: 94, vision: 65, browser: 50, image_gen: 15, moa: 10 },
  },
  development: {
    description: 'Terminal, file tools, reasoning with occasional web',
    toolsets: { terminal: 80, file: 80, moa: 60, web: 30, vision: 10 },
  },
  safe: {
    description: 'All tools except terminal for safety',
    toolsets: { web: 80, browser: 70, vision: 60, image_gen: 60, moa: 50 },
  },
  balanced: {
    description: 'Equal probability of all toolsets',
    toolsets: { web: 50, vision: 50, image_gen: 50, terminal: 50, file: 50, moa: 50, browser: 50 },
  },
  minimal: {
    description: 'Only web tools for basic research',
    toolsets: { web: 100 },
  },
  terminal_only: {
    description: 'Terminal and file tools for code execution',
    toolsets: { terminal: 100, file: 100 },
  },
  terminal_web: {
    description: 'Terminal and file with web for documentation',
    toolsets: { terminal: 100, file: 100, web: 100 },
  },
  creative: {
    description: 'Image generation and vision analysis focus',
    toolsets: { image_gen: 90, vision: 90, web: 30 },
  },
  reasoning: {
    description: 'Heavy MoA usage with minimal other tools',
    toolsets: { moa: 90, web: 30, terminal: 20 },
  },
  browser_use: {
    description: 'Full browser-based web interaction',
    toolsets: { browser: 100, web: 80, vision: 70 },
  },
  browser_only: {
    description: 'Only browser automation tools',
    toolsets: { browser: 100 },
  },
  browser_tasks: {
    description: 'Browser-focused distribution for task generation',
    toolsets: { browser: 97, vision: 12, terminal: 15 },
  },
  terminal_tasks: {
    description: 'Terminal-focused distribution for task generation',
    toolsets: { terminal: 97, file: 97, web: 97, browser: 75, vision: 50, image_gen: 10 },
  },
  mixed_tasks: {
    description: 'Mixed browser + terminal for complex tasks',
    toolsets: { browser: 92, terminal: 92, file: 92, web: 35, vision: 15, image_gen: 15 },
  },
}

// ── API ──────────────────────────────────────────────────────────────────────

/**
 * Get a distribution by name.
 */
export function getDistribution(name: string): DistributionDef | undefined {
  return DISTRIBUTIONS[name]
}

/**
 * List all distribution names.
 */
export function listDistributions(): string[] {
  return Object.keys(DISTRIBUTIONS)
}

/**
 * Sample which toolsets are active for a given distribution.
 * Each toolset is included if random(0,100) < its probability.
 * Returns the list of selected toolset names.
 */
export function sampleToolsets(distributionName: string): string[] {
  const dist = DISTRIBUTIONS[distributionName]
  if (!dist) return []

  const selected: string[] = []
  for (const [tsName, probability] of Object.entries(dist.toolsets)) {
    if (Math.random() * 100 < probability) {
      selected.push(tsName)
    }
  }
  return selected
}

/**
 * Register a custom distribution at runtime.
 */
export function registerDistribution(name: string, def: DistributionDef): void {
  DISTRIBUTIONS[name] = def
}
