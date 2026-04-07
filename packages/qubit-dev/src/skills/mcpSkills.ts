const cache = new Map<string, unknown>()

export const fetchMcpSkillsForClient = Object.assign(
  async function fetchMcpSkillsForClient(_client: unknown): Promise<unknown[]> {
    return []
  },
  { cache },
)