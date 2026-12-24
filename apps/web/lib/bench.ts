import type { BenchResult } from "../build/home-source.ts"
import { escapeHtml } from "./html.ts"

export interface Metric {
  key: Exclude<keyof BenchResult, "framework" | "runtime" | "sourceMb">
  name: string
  unit?: string
  /** The longer bar is the better one. */
  high?: boolean
}

export const METRICS: Metric[] = [
  { key: "buildS", name: "Production build", unit: "s" },
  { key: "coldStartMs", name: "Start to first page", unit: "ms" },
  { key: "homeRps", name: "Home pages a second", high: true },
  { key: "postsRps", name: "Post lists a second", high: true },
  { key: "navSecondMs", name: "Second navigation", unit: "ms" },
  { key: "clientJsKb", name: "Script in the browser", unit: "KB" },
  { key: "installMb", name: "Installed size", unit: "MB" },
]

const isHamur = ({ framework }: BenchResult): boolean => framework === "Hamur"

export interface Bar {
  name: string
  own: boolean
  value: number
  shown: string
  /** Of the longest bar, 0 to 1. */
  part: number
}

/** The results of one figure, the best first; one that a framework has no figure for leaves it out. */
export function barsOf(results: BenchResult[], { key, unit, high }: Metric): Bar[] {
  const rows = results.flatMap((result) => {
    const figure = result[key]
    if (figure === undefined) return []
    const value = key === "installMb" ? Math.round((figure + (result.sourceMb ?? 0)) * 10) / 10 : figure
    const own = isHamur(result)
    return [{ name: own ? `Hamur on ${result.runtime === "bun" ? "Bun" : "Node"}` : result.framework, own, value }]
  })
  const longest = Math.max(...rows.map(({ value }) => value))
  return rows
    .toSorted((a, b) => (high ? b.value - a.value : a.value - b.value))
    .map((row) => ({
      ...row,
      shown: row.value.toLocaleString("en-US") + (unit ? ` ${unit}` : ""),
      part: Math.round((row.value / longest) * 1000) / 1000,
    }))
}

/** Where another framework is the first of the list, in one sentence. */
export function behind(results: BenchResult[]): string {
  const lost = METRICS.flatMap((metric) => {
    const [best] = barsOf(results, metric)
    return best && !best.own ? [`${metric.name.toLowerCase()} (${best.name})`] : []
  })
  return lost.length ? `Another framework leads in ${new Intl.ListFormat("en").format(lost)}.` : ""
}

export const barList = (bars: Bar[]): string =>
  bars
    .map(
      ({ name, own, shown, part }) =>
        `<div class="sv-bar"${own ? " data-own" : ""}><span>${escapeHtml(name)}</span><div class="sv-long" aria-hidden="true"><i style="--v:${part}"></i></div><b>${shown}</b></div>`,
    )
    .join("")
