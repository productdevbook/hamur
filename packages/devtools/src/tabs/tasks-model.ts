import type { TaskRunRecord } from "hamur/kit"

/** The tab keeps the newest settled runs the runner keeps. */
export const KEPT_SETTLED = 200

export const isSettled = (run: TaskRunRecord): boolean => run.status !== "pending" && run.status !== "running"

/** Puts `incoming` into `runs` by id, then drops the oldest settled runs beyond `KEPT_SETTLED`; a settled run is not replaced by an unsettled one. */
export function mergeRuns(runs: Map<string, TaskRunRecord>, incoming: readonly TaskRunRecord[]): void {
  for (const run of incoming) {
    const known = runs.get(run.id)
    if (known && isSettled(known) && !isSettled(run)) continue
    runs.delete(run.id)
    runs.set(run.id, run)
  }
  const settled = [...runs.values()].filter(isSettled)
  for (const run of settled.slice(0, Math.max(0, settled.length - KEPT_SETTLED))) runs.delete(run.id)
}

/** Newest `createdAt` first. */
export const newestFirst = (runs: ReadonlyMap<string, TaskRunRecord>): TaskRunRecord[] =>
  [...runs.values()].sort((a, b) => b.createdAt - a.createdAt)

/** The `pending` runs, the soonest start first. */
export const pendingFirst = (runs: ReadonlyMap<string, TaskRunRecord>): TaskRunRecord[] =>
  [...runs.values()]
    .filter((run) => run.status === "pending")
    .sort((a, b) => (a.startsAt ?? a.createdAt) - (b.startsAt ?? b.createdAt))

export function durationText(ms: number | undefined): string {
  if (ms === undefined) return "–"
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`
}

export function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** The payload box's text as a request body: empty is no payload, anything else must be JSON. */
export function payloadBody(text: string): string {
  const trimmed = text.trim()
  if (trimmed === "") return "{}"
  try {
    return JSON.stringify({ payload: JSON.parse(trimmed) })
  } catch (error) {
    throw new Error(`The payload must be JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/** What a failed task endpoint answer says: its `message`, else its text. */
export function failureText(status: number, body: string): string {
  try {
    const parsed = JSON.parse(body) as { message?: unknown; error?: unknown }
    const message = typeof parsed.message === "string" ? parsed.message : parsed.error
    if (typeof message === "string" && message) return message
  } catch {}
  return body.trim() || `The task endpoint answered ${status}`
}
