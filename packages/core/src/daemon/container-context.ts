export function resolveDaemonContainerContext(
  env: Record<string, string | undefined> = process.env,
): string | null {
  return env.QUBIT_CONTAINER_HINT?.trim() || env.QUBIT_CONTAINER?.trim() || null;
}
