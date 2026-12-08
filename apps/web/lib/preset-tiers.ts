import tiers from "../data/preset-tiers.json" with { type: "json" }
import { escapeHtml } from "./html.ts"

export type PresetTier = "deployed" | "run" | "built"

export interface PresetTierRow {
  tier: PresetTier
  jobs: string[]
}

export const PRESET_TIERS: Record<string, PresetTierRow> = tiers as Record<string, PresetTierRow>

export const TIER_MEANING: Record<PresetTier, string> = {
  deployed:
    "A workflow builds a fixture with this preset, deploys it to the platform and checks its pages on every push to `main` that touches the preset.",
  run: "The conformance suite runs against this preset's output in CI.",
  built: "The preset's tests build a fixture with it and check the output; none runs the conformance suite.",
}

const PRESET_PAGE = /^\/deploy\/presets\/([^/]+)$/

export const presetOfPath = (path: string): string | undefined => PRESET_PAGE.exec(path)?.[1]

const code = (text: string) => text.replace(/`([^`]+)`/g, (_, inner: string) => `<code>${escapeHtml(inner)}</code>`)

/** The paragraph that opens a preset page: its tier, what the tier means and the jobs behind it. */
export function tierParagraph(preset: string): string {
  const row = PRESET_TIERS[preset]
  if (!row) return ""
  const jobs = row.jobs.map((job) => `<code>${escapeHtml(job)}</code>`).join(", ")
  return `<p data-preset-tier="${row.tier}">Tier: <strong>${row.tier}</strong>. ${code(TIER_MEANING[row.tier])} Jobs: ${jobs}.</p>`
}

/** Puts the tier paragraph after the page's first heading. */
export function withPresetTier(html: string, path: string): string {
  const preset = presetOfPath(path)
  const paragraph = preset ? tierParagraph(preset) : ""
  if (!paragraph) return html
  const end = html.indexOf("</h1>")
  return end === -1 ? paragraph + html : html.slice(0, end + 5) + paragraph + html.slice(end + 5)
}
