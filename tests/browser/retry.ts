/** When Chrome reported `net::ERR_NETWORK_CHANGED` (docker veth churn on a shared CI box), as `performance.now()` values. */
export const networkChanges: number[] = []

export const recordNetworkChange = (at = performance.now()): void => void networkChanges.push(at)

/**
 * Runs `attempt`; when it fails and a network change was recorded since it started, runs it once more.
 * A failure without a network change, and a second failure, are thrown as they are.
 */
export async function withNetworkRetry(
  name: string,
  attempt: () => Promise<void>,
  changes: readonly number[] = networkChanges,
  log: (line: string) => void = console.log,
): Promise<void> {
  const start = performance.now()
  try {
    await attempt()
  } catch (error) {
    if (!changes.some((at) => at >= start)) throw error
    log(`[runner] retried ${name} after ERR_NETWORK_CHANGED`)
    await attempt()
  }
}
