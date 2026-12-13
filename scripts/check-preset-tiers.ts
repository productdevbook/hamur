import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { HOST_ALIASES, PRESETS } from "../packages/hamur/src/presets/index.ts"
import { PRESET_TIERS, type PresetTierRow } from "../packages/hamur/src/presets/tiers.ts"

const SMOKE_WORKFLOWS = ["cloudflare-smoke.yml", "netlify-smoke.yml", "vercel.yml"]
const CONFORMANCE = "check.yml#conformance"

export interface TierInput {
  tiers: Record<string, PresetTierRow>
  presets: string[]
  aliases: string[]
}

const workflowText = (root: string, file: string): string | undefined => {
  const path = join(root, ".github/workflows", file)
  return existsSync(path) ? readFileSync(path, "utf8") : undefined
}

const hasJob = (text: string, job: string) => new RegExp(`^  ${job}:\\s*$`, "m").test(text)

const matrixPresets = (check: string): string[] => {
  const match = /matrix:\s*\n\s*presets: \[([^\]]+)\]/.exec(check)
  return match ? match[1]!.replaceAll(/["',]/g, " ").split(/\s+/).filter(Boolean) : []
}

/** What a smoke workflow does when its secrets are empty: a push to `main` of the repository fails, a pull request from a fork skips. */
function secretViolations(root: string, file: string): string[] {
  const text = workflowText(root, file)
  if (text === undefined) return []
  const flag = /^\s+(HAS_[A-Z_]+):/m.exec(text)?.[1]
  if (!flag) return [`${file}: no HAS_<PLATFORM> variable`]
  const at = text.indexOf(`if: env.${flag} != 'true'`)
  if (at === -1) return [`${file}: no step runs when ${flag} is not 'true'`]
  const step = text.slice(at).split("\n      - ")[0]!
  const errors: string[] = []
  if (!/::error::[A-Z_]+(?: or [A-Z_]+)? is empty; the [\w -]+ deploy of a push to main cannot be skipped/.test(step))
    errors.push(
      `${file}: the ${flag} step must print "::error::<SECRET> is empty; the <platform> deploy of a push to main cannot be skipped" on a push to main`,
    )
  if (!/exit 1/.test(step) || !step.includes("productdevbook/hamur") || !step.includes("refs/heads/main"))
    errors.push(`${file}: the ${flag} step skips on a push to main of productdevbook/hamur; it must fail there`)
  return errors
}

export function checkPresetTiers(root: string, input: TierInput): string[] {
  const { tiers, presets, aliases } = input
  const errors: string[] = []
  const check = workflowText(root, "check.yml") ?? ""
  const matrix = matrixPresets(check)
  if (matrix.length === 0) errors.push("check.yml: the conformance matrix lists no preset")

  for (const name of [...presets, ...aliases])
    if (!tiers[name]) errors.push(`${name}: a built-in preset with no row in tiers.ts`)

  for (const [name, row] of Object.entries(tiers)) {
    if (![...presets, ...aliases].includes(name)) errors.push(`${name}: a row for no built-in preset`)
    if (!["deployed", "run", "built"].includes(row.tier)) errors.push(`${name}: unknown tier "${row.tier}"`)
    if (row.jobs.length === 0) errors.push(`${name}: no job behind its tier`)
    for (const job of row.jobs) {
      if (job.includes("#")) {
        const [file, id] = job.split("#") as [string, string]
        const text = workflowText(root, file)
        if (text === undefined || !hasJob(text, id)) errors.push(`${name}: "${job}" names no workflow job`)
      } else if (!existsSync(join(root, job))) errors.push(`${name}: "${job}" names no test file`)
    }
    const conformance = row.jobs.includes(CONFORMANCE)
    const deploys = row.jobs.some((job) => SMOKE_WORKFLOWS.some((file) => job.startsWith(`${file}#`)))
    if (matrix.includes(name) && !conformance)
      errors.push(`${name}: in the conformance matrix, but ${CONFORMANCE} is not among its jobs`)
    if (conformance && !matrix.includes(name) && !aliases.includes(name))
      errors.push(`${name}: lists ${CONFORMANCE} but is not in the conformance matrix`)
    if (row.tier === "run" && !conformance) errors.push(`${name}: tier run without ${CONFORMANCE}`)
    if (row.tier === "built" && conformance) errors.push(`${name}: tier built but ${CONFORMANCE} runs it`)
    if (row.tier === "deployed" && !deploys) errors.push(`${name}: tier deployed without a smoke workflow job`)
    if (row.tier !== "deployed" && deploys)
      errors.push(`${name}: a smoke workflow deploys it, so its tier is deployed, not ${row.tier}`)
  }

  for (const file of SMOKE_WORKFLOWS) errors.push(...secretViolations(root, file))
  return errors
}

if (import.meta.main) {
  const errors = checkPresetTiers(process.cwd(), {
    tiers: PRESET_TIERS,
    presets: PRESETS.map((preset) => preset.name),
    aliases: HOST_ALIASES,
  })
  for (const error of errors) console.error(error)
  if (errors.length > 0) process.exit(1)
  console.log(`${Object.keys(PRESET_TIERS).length} preset tiers match the workflows`)
}
