import type { MetricAttributes, MetricPoint, MetricsSnapshot } from "./metrics.ts"

const UNIT_SUFFIX: Record<string, string> = { s: "seconds", By: "bytes" }

/** `.`, `/` and `-` become `_`, then the unit's suffix (`_seconds`, `_bytes`) unless the name already ends with it. */
export function prometheusName(name: string, unit: string): string {
  const base = name.replace(/[./-]/g, "_")
  const suffix = UNIT_SUFFIX[unit]
  return suffix && !base.endsWith(`_${suffix}`) ? `${base}_${suffix}` : base
}

const labelName = (name: string) => {
  const safe = name.replace(/[^A-Za-z0-9_]/g, "_")
  return /^[0-9]/.test(safe) ? `_${safe}` : safe
}

const labelValue = (value: string) => value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")
const help = (text: string) => text.replace(/\\/g, "\\\\").replace(/\n/g, "\\n")

export function formatNumber(value: number): string {
  if (Number.isNaN(value)) return "NaN"
  if (value === Infinity) return "+Inf"
  if (value === -Infinity) return "-Inf"
  return String(value)
}

function labels(attributes: MetricAttributes, extra?: [string, string]): string {
  const pairs = Object.entries(attributes).map(([name, value]) => `${labelName(name)}="${labelValue(String(value))}"`)
  if (extra) pairs.push(`${extra[0]}="${labelValue(extra[1])}"`)
  return pairs.length ? `{${pairs.join(",")}}` : ""
}

function histogramLines(name: string, point: MetricPoint, lines: string[]): void {
  const bounds = point.bounds ?? []
  const buckets = point.buckets ?? []
  let cumulative = 0
  bounds.forEach((bound, i) => {
    cumulative += buckets[i] ?? 0
    lines.push(`${name}_bucket${labels(point.attributes, ["le", formatNumber(bound)])} ${cumulative}`)
  })
  lines.push(`${name}_bucket${labels(point.attributes, ["le", "+Inf"])} ${point.count ?? 0}`)
  lines.push(`${name}_sum${labels(point.attributes)} ${formatNumber(point.sum ?? 0)}`)
  lines.push(`${name}_count${labels(point.attributes)} ${point.count ?? 0}`)
}

/** The text exposition format 0.0.4 of a snapshot; of two metrics with one name the first is written. */
export function renderPrometheus(
  snapshot: MetricsSnapshot,
  leftOut?: (skipped: string, kept: string, name: string) => void,
): string {
  const lines: string[] = []
  const written = new Map<string, string>()
  for (const metric of snapshot.metrics) {
    const base = prometheusName(metric.name, metric.unit)
    const name = metric.type === "counter" && !base.endsWith("_total") ? `${base}_total` : base
    const kept = written.get(name)
    if (kept !== undefined) {
      leftOut?.(metric.name, kept, name)
      continue
    }
    written.set(name, metric.name)
    if (metric.description) lines.push(`# HELP ${name} ${help(metric.description)}`)
    lines.push(`# TYPE ${name} ${metric.type}`)
    for (const point of metric.points) {
      if (metric.type === "histogram") histogramLines(name, point, lines)
      else lines.push(`${name}${labels(point.attributes)} ${formatNumber(point.value ?? 0)}`)
    }
  }
  return lines.length ? `${lines.join("\n")}\n` : ""
}
