import { expect, test } from "bun:test"
import { join } from "node:path"
import { packageDirs, readPackageJson } from "../../scripts/lib/source.ts"
import { tierOf, type StabilityManifest, type Tier } from "../../scripts/lib/stability.ts"

const PAGES = join(import.meta.dir, "content/14-api-reference")
const LINES: Record<Tier, string | undefined> = {
  stable: undefined,
  experimental: "Experimental: a minor release may change it.",
  internal: "Internal: an app never imports it, and any release may change it.",
}

/** The tier of every entry by the specifier the docs write; the adapters with one page share `@hamur/adapter-<library>`. */
function documentedTiers(): Map<string, Set<Tier>> {
  const tiers = new Map<string, Set<Tier>>()
  for (const dir of packageDirs(join(import.meta.dir, "../.."))) {
    const pkg = readPackageJson(dir) as StabilityManifest
    for (const key of Object.keys(pkg.exports ?? {})) {
      const shared = pkg.name!.startsWith("@hamur/adapter-") && pkg.name !== "@hamur/adapter-qwik"
      const specifier = `${shared ? "@hamur/adapter-<library>" : pkg.name}${key.slice(1)}`
      tiers.set(specifier, (tiers.get(specifier) ?? new Set<Tier>()).add(tierOf(pkg, key)))
    }
  }
  return tiers
}

const tiers = documentedTiers()

const pages = await Promise.all(
  [...new Bun.Glob("*.md").scanSync(PAGES)].sort().map(async (page) => ({
    page,
    lines: (await Bun.file(join(PAGES, page)).text()).split("\n"),
  })),
)

test("an entry of the adapters that share a page has one tier", () => {
  expect([...tiers].filter(([, set]) => set.size > 1).map(([specifier]) => specifier)).toEqual([])
})

test("the first line of an entry's section says its tier, and a stable entry has no such line", () => {
  const problems: string[] = []
  const found = new Set<string>()
  for (const { page, lines } of pages)
    lines.forEach((line, index) => {
      if (!/^#{1,4} /.test(line)) return
      const first = lines.slice(index + 1).find((text) => text.trim()) ?? ""
      for (const [, specifier] of line.matchAll(/`([^`]+)`/g)) {
        const tier = [...(tiers.get(specifier!) ?? [])][0]
        if (!tier) continue
        found.add(specifier!)
        for (const [name, text] of Object.entries(LINES))
          if (text && first.includes(text) !== (name === tier))
            problems.push(`${page}:${index + 1} ${specifier} is ${tier}: ${name === tier ? "add" : "remove"} "${text}"`)
      }
    })
  expect(problems).toEqual([])
  expect([...tiers].filter(([name, set]) => !set.has("stable") && !found.has(name)).map(([name]) => name)).toEqual([])
})

test("the Tier column of the index is what the packages say", () => {
  const rows = pages
    .find(({ page }) => page === "index.md")!
    .lines.filter((line) => line.startsWith("|"))
    .map((line) =>
      line
        .slice(1, -1)
        .split("|")
        .map((cell) => cell.trim()),
    )
  expect(rows[0]!.slice(0, 3)).toEqual(["Page", "Import from", "Tier"])
  for (const [, from, cell] of rows.slice(2)) {
    const listed = [...from!.matchAll(/`([^`]+)`/g)].map(([, name]) => {
      const known = name === "@hamur/test-utils/<library>" ? "@hamur/test-utils/react" : name!
      const shared = known.replace(/^@hamur\/adapter-(?!qwik\b)[a-z]+/, "@hamur/adapter-<library>")
      return { name: name!, tier: [...(tiers.get(shared) ?? [])][0] }
    })
    const [main] = listed
    const others = listed.filter(({ tier }) => tier !== main!.tier).map(({ name, tier }) => `\`${name}\` ${tier}`)
    expect(cell, from).toBe([main!.tier, ...others].join("; "))
  }
})
