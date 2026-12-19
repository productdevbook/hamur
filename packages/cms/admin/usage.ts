import type { ShownUsage } from "../src/server/usage.ts"

const LABELS: Record<string, string> = {
  entries: "Entries",
  media_bytes: "Media",
  users: "Users",
  requests: "Requests today",
}

/** `12.5 MB`, in decimal units. */
const bytesText = (bytes: number) =>
  bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${(bytes / 1e6).toFixed(1)} MB`

/** Each metric of a site as its name and `3 of 500`, or `3` on a plan without a limit for it. */
export const usageLines = (usage: Readonly<Record<string, ShownUsage>>): Array<[label: string, text: string]> =>
  Object.entries(usage).map(([metric, { value, limit }]) => {
    const text = metric === "media_bytes" ? bytesText : (count: number) => count.toLocaleString("en")
    return [LABELS[metric] ?? metric, limit === undefined ? text(value) : `${text(value)} of ${text(limit)}`]
  })
