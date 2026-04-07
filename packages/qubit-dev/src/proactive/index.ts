const subscribers = new Set<() => void>()

let proactiveActive = false
let proactivePaused = false
let contextBlocked = false

function notify(): void {
  for (const subscriber of subscribers) {
    subscriber()
  }
}

export function subscribeToProactiveChanges(
  callback: () => void,
): () => void {
  subscribers.add(callback)
  return () => subscribers.delete(callback)
}

export function isProactiveActive(): boolean {
  return proactiveActive && !contextBlocked
}

export function isProactivePaused(): boolean {
  return proactivePaused
}

export function activateProactive(_source: string): void {
  proactiveActive = true
  proactivePaused = false
  notify()
}

export function deactivateProactive(): void {
  proactiveActive = false
  proactivePaused = false
  notify()
}

export function pauseProactive(): void {
  proactivePaused = true
  notify()
}

export function resumeProactive(): void {
  proactivePaused = false
  notify()
}

export function setContextBlocked(blocked: boolean): void {
  contextBlocked = blocked
  notify()
}