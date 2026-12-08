import { describe, expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import { join } from "node:path"
import { PRESET_TIERS, TIER_MEANING, presetOfPath, tierParagraph, withPresetTier } from "./lib/preset-tiers.ts"

const web = import.meta.dir
const pageNames = readdirSync(join(web, "content/11-deploy/presets")).map((file) =>
  file.replace(/^[\d.]+-/, "").replace(/\.md$/, ""),
)

describe("preset tiers", () => {
  test("every preset page has a row, and no row is left over", () => {
    expect(Object.keys(PRESET_TIERS).sort()).toEqual([...pageNames].sort())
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
