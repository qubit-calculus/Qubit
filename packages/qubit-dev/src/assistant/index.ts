let assistantForced = false

export function markAssistantForced(): void {
  assistantForced = true
}

export function isAssistantForced(): boolean {
  return assistantForced
}

export function isAssistantMode(): boolean {
  return assistantForced
}

export async function initializeAssistantTeam(): Promise<{
  members: never[]
}> {
  return { members: [] }
}

export function getAssistantSystemPromptAddendum(): string {
  return ''
}