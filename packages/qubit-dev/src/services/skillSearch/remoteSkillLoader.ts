export async function loadRemoteSkill(slug: string, url: string): Promise<{
  cacheHit: boolean
  latencyMs: number
  skillPath: string
  content: string
  fileCount: number
  totalBytes: number
  fetchMethod: 'disabled'
}> {
  const content = `# ${slug}\n\nRemote skill loading is not available in this workspace snapshot.\nSource: ${url}\n`

  return {
    cacheHit: false,
    latencyMs: 0,
    skillPath: slug,
    content,
    fileCount: 1,
    totalBytes: content.length,
    fetchMethod: 'disabled',
  }
}