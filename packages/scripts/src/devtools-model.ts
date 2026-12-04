import { appGlobal } from "hamur/adapter"
import type { ConsentRecord, ScriptRecord } from "./runtime/devtools.ts"

/** The `window` key of the scripts registry the Scripts tab reads, `__<appId>_scripts`, set in `hamur dev` only. */
export const SCRIPTS_HOOK = appGlobal("_scripts")

/** What a row's status chip says; `blocked` is a script waiting for a consent that is not granted. */
export type ShownStatus = "waiting" | "loading" | "ready" | "blocked" | "failed" | "removed"

export const STATUS_LOOK: Record<ShownStatus, { text: string; dot: string; bar: string }> = {
  waiting: { text: "text-fg-3", dot: "bg-fg-3", bar: "bg-active" },
  loading: { text: "text-blue", dot: "bg-blue", bar: "bg-blue" },
  ready: { text: "text-green", dot: "bg-green", bar: "bg-green" },
  blocked: { text: "text-red", dot: "bg-red", bar: "bg-red opacity-55" },
  failed: { text: "text-red", dot: "bg-red", bar: "bg-red" },
  removed: { text: "text-fg-4", dot: "bg-fg-4", bar: "bg-active" },
}

const BY_STATUS: Record<ScriptRecord["status"], ShownStatus> = {
  awaitingLoad: "waiting",
  loading: "loading",
  loaded: "ready",
  error: "failed",
  removed: "removed",
}

export function shownStatus(record: Pick<ScriptRecord, "status" | "consent">): ShownStatus {
  if (record.status === "awaitingLoad" && record.consent && !record.consent.granted) return "blocked"
  return BY_STATUS[record.status]
}

/** The URL as the tab shows it: no scheme. */
export const shortSrc = (src: string): string => src.replace(/^https?:\/\//, "")

/** The seconds the timeline axis covers: at least 3, and up to the next whole second after `now`. */
export const axisSeconds = (now: number): number => Math.max(3, Math.ceil(now / 1000))

export interface Segment {
  status: ShownStatus
  /** Percent of the axis. */
  left: number
  width: number
}

/** The bar of one script: each status from its change to the next one, the last until `now`; a still-blocked script's last segment is `blocked`. */
export function segments(record: Pick<ScriptRecord, "timeline" | "consent">, now: number, seconds: number): Segment[] {
  const span = seconds * 1000
  const blocked =
    shownStatus({ status: record.timeline.at(-1)?.status ?? "awaitingLoad", consent: record.consent }) === "blocked"
  return record.timeline.map(({ status, at }, index) => {
    const end = record.timeline[index + 1]?.at ?? now
    const left = Math.min(100, (at / span) * 100)
    const shown = index === record.timeline.length - 1 && blocked ? "blocked" : BY_STATUS[status]
    return { status: shown, left, width: Math.max(0, Math.min(100 - left, ((end - at) / span) * 100)) }
  })
}

/** The chips of the consent line: one per category and the whole grant, as `{ text, granted }`. */
export function consentChips(consent: ConsentRecord | undefined): Array<{ text: string; granted: boolean }> {
  if (!consent) return []
  if (consent.all) return [{ text: "all granted", granted: true }]
  return [
    ...consent.granted.map((name) => ({ text: `${name} granted`, granted: true })),
    ...consent.denied.map((name) => ({ text: `${name} denied`, granted: false })),
  ]
}
