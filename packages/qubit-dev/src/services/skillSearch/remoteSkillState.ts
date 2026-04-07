type RemoteSkillMeta = {
  slug: string
  url: string
}

const discoveredRemoteSkills = new Map<string, RemoteSkillMeta>()

export function stripCanonicalPrefix(commandName: string): string | null {
  const prefix = '_canonical_'
  return commandName.startsWith(prefix)
    ? commandName.slice(prefix.length)
    : null
}

export function getDiscoveredRemoteSkill(
  slug: string,
): RemoteSkillMeta | undefined {
  return discoveredRemoteSkills.get(slug)
}

export function rememberDiscoveredRemoteSkill(meta: RemoteSkillMeta): void {
  discoveredRemoteSkills.set(meta.slug, meta)
}

export function clearDiscoveredRemoteSkills(): void {
  discoveredRemoteSkills.clear()
}