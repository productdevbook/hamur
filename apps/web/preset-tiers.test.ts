import { describe, expect, test } from "bun:test"
import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { PRESETS } from "../../packages/hamur/src/presets/index.ts"
import { PRESET_TIERS, TIER_MEANING, presetOfPath, tierParagraph, withPresetTier } from "./lib/preset-tiers.ts"

const web = import.meta.dir
const root = join(web, "../..")
const workflows = join(root, ".github/workflows")
const pageNames = readdirSync(join(web, "content/11-deploy/presets")).map((file) =>
  file.replace(/^[\d.]+-/, "").replace(/\.md$/, ""),
)

const workflowText = (file: string) => Bun.file(join(workflows, file)).text()

describe("preset tiers", () => {
  test("every preset page and every built-in preset has a row, and no row is left over", () => {
    expect(Object.keys(PRESET_TIERS).sort()).toEqual([...pageNames].sort())
    for (const preset of PRESETS) expect(PRESET_TIERS[preset.name]).toBeDefined()
  })

  test("every job names a job of a workflow or a file of the repository", async () => {
    for (const [preset, row] of Object.entries(PRESET_TIERS)) {
      expect(row.jobs.length, preset).toBeGreaterThan(0)
      for (const job of row.jobs) {
        if (job.includes("#")) {
          const [file, name] = job.split("#") as [string, string]
          expect(existsSync(join(workflows, file)), `${preset}: ${job}`).toBe(true)
          expect(await workflowText(file), `${preset}: ${job}`).toMatch(new RegExp(`^  ${name}:$`, "m"))
        } else {
          expect(existsSync(join(root, job)), `${preset}: ${job}`).toBe(true)
        }
      }
    }
  })

  test("the conformance matrix and the tiers agree", async () => {
    const matrix = /matrix:\s*\n\s*preset: \[([^\]]+)\]/.exec(await workflowText("check.yml"))![1]!
    const inMatrix = matrix.split(",").map((name) => name.trim())
    for (const [preset, row] of Object.entries(PRESET_TIERS)) {
      const runsConformance = row.jobs.includes("check.yml#conformance")
      const aliasOfNode = row.tier === "run" && !inMatrix.includes(preset) && preset !== "static"
      expect(runsConformance, preset).toBe(inMatrix.includes(preset) || aliasOfNode)
      if (row.tier === "run") expect(runsConformance, preset).toBe(true)
      if (row.tier === "built") expect(runsConformance, preset).toBe(false)
    }
  })

  test("a deployed preset has a smoke workflow job and a smoke test; no other tier lists one", () => {
    const smoke = ["cloudflare-smoke.yml#", "netlify-smoke.yml#", "vercel.yml#"]
    for (const [preset, row] of Object.entries(PRESET_TIERS)) {
      const deploys = row.jobs.some((job) => smoke.some((prefix) => job.startsWith(prefix)))
      expect(deploys, preset).toBe(row.tier === "deployed")
      if (deploys)
        expect(
          row.jobs.some((job) => /^tests\/[a-z-]*smoke[a-z-]*\.ts$/.test(job)),
          preset,
        ).toBe(true)
    }
  })

  test("the deploy index gives every preset a row with its tier and first job", async () => {
    const text = await Bun.file(join(web, "content/11-deploy/index.md")).text()
    const table = text.split("\n## Presets\n")[1]!.split("\n## ")[0]!
    const rows = new Map<string, string>()
    for (const line of table.split("\n")) {
      const match = /^\| \[`([^`]+)`\]\(\/deploy\/presets\/([^)]+)\) .*\| ([a-z]+): `([^`]+)` +\|$/.exec(line)
      if (!match) continue
      expect(match[2]).toBe(match[1]!)
      rows.set(match[1]!, `${match[3]}: ${match[4]}`)
    }
    expect([...rows.keys()].sort()).toEqual(Object.keys(PRESET_TIERS).sort())
    for (const [preset, row] of Object.entries(PRESET_TIERS))
      expect(rows.get(preset), preset).toBe(`${row.tier}: ${row.jobs[0]}`)
  })

  test("a preset page opens with its tier, its meaning and its jobs", () => {
    for (const [preset, row] of Object.entries(PRESET_TIERS)) {
      const html = withPresetTier(`<h1 id="x">Title</h1><p>Body</p>`, `/deploy/presets/${preset}`)
      expect(
        html.startsWith(`<h1 id="x">Title</h1><p data-preset-tier="${row.tier}">Tier: <strong>${row.tier}</strong>.`),
      ).toBe(true)
      expect(html.endsWith("<p>Body</p>")).toBe(true)
      for (const job of row.jobs) expect(html).toContain(`<code>${job}</code>`)
    }
    expect(TIER_MEANING.deployed).toContain("deploys it to the platform")
  })

  test("other pages and unknown presets are left alone", () => {
    expect(withPresetTier("<h1>A</h1>", "/deploy")).toBe("<h1>A</h1>")
    expect(withPresetTier("<h1>A</h1>", "/deploy/presets/mine")).toBe("<h1>A</h1>")
    expect(presetOfPath("/deploy/presets/bun")).toBe("bun")
    expect(tierParagraph("mine")).toBe("")
  })
})
