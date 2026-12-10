/** Why a Vitest process left no report: the signal or exit code it ended with, and the end of its output. */
export function noReportReason(
  code: number | null,
  signal: NodeJS.Signals | null,
  timedOut: boolean,
): string {
  if (signal) return `killed by ${signal}${timedOut ? ' at the 25 minute limit' : ''}`
  return code === null ? 'no exit status' : `exit code ${code}`
}

export function logTail(log: string, lines = 15): string {
  const text = log.trimEnd()
  if (!text) return '(the process printed nothing)'
  return text.split('\n').slice(-lines).join('\n')
}
