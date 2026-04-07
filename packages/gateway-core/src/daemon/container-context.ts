export function resolveDaemonContainerContext(
  env: Record<string, string | undefined> = process.env,
): string | null {
  return env.qubit_CONTAINER_HINT?.trim() || env.qubit_CONTAINER?.trim() || null;
}
