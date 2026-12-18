const MINUTE = 60_000
const WAIT_MAX = 60

/** How long what left the app and failed is tried again, in ms from its first failure. */
export const RETRY_FOR = 24 * 60 * MINUTE

/** The wait after `failures` failed tries, 1, 2, 4 and so on up to 60 minutes, in ms and as a log line says it. */
export function retryWait(failures: number): { ms: number; text: string } {
  const minutes = Math.min(2 ** (failures - 1), WAIT_MAX)
  return { ms: minutes * MINUTE, text: minutes === 1 ? "1 minute" : `${minutes} minutes` }
}
