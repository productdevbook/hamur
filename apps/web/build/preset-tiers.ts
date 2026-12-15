import { dirname, join } from "node:path"
import type { PresetTier } from "../../../packages/hamur/src/presets/tiers.ts"

// A copy of the docs app outside apps/web (versions.slow.test.ts) resolves only the package specifier.
export const { PRESET_TIERS } = (await import(
  join(dirname(Bun.resolveSync("hamur", import.meta.dir)), "presets/tiers.ts")
)) as typeof import("../../../packages/hamur/src/presets/tiers.ts")

export const TIER_MEANING: Record<PresetTier, string> = {
  deployed:
    "A workflow builds a fixture with this preset, deploys it to the platform and checks its pages on every push to `main` that touches the preset.",
  run: "The conformance suite runs against this preset's output in CI.",
  built: "The preset's tests build a fixture with it and check the output; none runs the conformance suite.",
}

const PRESET_PAGE = /^\/deploy\/presets\/([^/]+)$/

export const presetOfPath = (path: string): string | undefined => PRESET_PAGE.exec(path)?.[1]

/** The paragraph that opens a preset page: its tier, what the tier means and the jobs behind it. */
export function tierParagraph(preset: string): string {
  const row = PRESET_TIERS[preset]
  if (!row) return ""
  const jobs = row.jobs.map((job) => `\`${job}\``).join(", ")
  return `Tier: **${row.tier}**. ${TIER_MEANING[row.tier]} Jobs: ${jobs}.`
}

/** Puts the tier paragraph after the page's first heading. */
export function withPresetTier(body: string, path: string): string {
  const preset = presetOfPath(path)
  const paragraph = preset ? tierParagraph(preset) : ""
  if (!paragraph) return body
  const lines = body.split("\n")
  const heading = lines.findIndex((line) => line.startsWith("# "))
  lines.splice(heading + 1, 0, "", paragraph)
  return lines.join("\n")
}
