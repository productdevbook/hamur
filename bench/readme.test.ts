import { describe, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { addRun, HISTORY, readRun, type Result, type Run } from "./history.ts"
import { failedSection, machine, NAV_FIRST, NAV_HOVER, NAV_SECOND, README, replaceSection, SECTIONS } from "./readme.ts"

const marked = (name: string, inside: string) => `<!-- ${name}:start -->\n${inside}\n<!-- ${name}:end -->`
const document = [
  "# Title",
  "text before  ",
  marked("graphql", "\n_Not run yet._\n"),
  "between\n\n\n",
  marked("i18n", "old"),
  "text after\n",
].join("\n")

describe("replaceSection", () => {
  test("replaces one section and keeps every other byte", () => {
    const next = replaceSection(document, "i18n", "## i18n overhead\n\nbody\n")
    expect(next).toBe(
      document.replace(marked("i18n", "old"), "<!-- i18n:start -->\n\n## i18n overhead\n\nbody\n\n<!-- i18n:end -->"),
    )
    expect(next.slice(0, document.indexOf("<!-- i18n:start -->"))).toBe(
      document.slice(0, document.indexOf("<!-- i18n:start -->")),
    )
    expect(next.endsWith("\n<!-- i18n:end -->\ntext after\n")).toBe(true)
  })

  test("gives the same text when called twice with the same body", () => {
    const once = replaceSection(document, "graphql", "## GraphQL\n\nrows\n\n")
    expect(replaceSection(once, "graphql", "## GraphQL\n\nrows\n\n")).toBe(once)
  })

  test("refuses a missing start, a missing end, an end before its start and a marker twice", () => {
    const message = (name: string) =>
      `bench/README.md: section "${name}" needs <!-- ${name}:start --> and <!-- ${name}:end -->, once each, in that order`
    expect(() => replaceSection("<!-- i18n:end -->", "i18n", "x")).toThrow(message("i18n"))
    expect(() => replaceSection("<!-- i18n:start -->", "i18n", "x")).toThrow(message("i18n"))
    expect(() => replaceSection("<!-- i18n:end -->\n<!-- i18n:start -->", "i18n", "x")).toThrow(message("i18n"))
    expect(() => replaceSection(`${document}\n${marked("i18n", "again")}`, "i18n", "x")).toThrow(message("i18n"))
    expect(() => replaceSection(document, "asynccontext", "x")).toThrow(message("asynccontext"))
  })
})

/** The README without its navigation rows, which a run before them did not write. */
const withoutNavigation = async () => (await readFile(README, "utf8")).replace(/^\| Navigation to `\/posts`.*\n/gm, "")

describe("history", () => {
  test("reads the frameworks tables of the README", async () => {
    const run = readRun(await readFile(README, "utf8"))
    expect(run.react.map((r) => r.framework)).toEqual([
      "Next.js",
      "vinext",
      "TanStack Start",
      "Astro",
      "Hamur",
      "Hamur",
    ])
    expect(run.vue.map((r) => r.framework)).toEqual(["Nuxt", "Hamur", "Hamur"])
    expect([...run.react, ...run.vue].every((r) => (r.framework === "Hamur") === !r.version)).toBe(true)
    expect([...run.react, ...run.vue].every((r) => r.buildS > 0 && r.homeRps > 0 && r.clientJsKb > 0)).toBe(true)
  })

  test("reads the p99 of both routes and no navigation from a table without it", async () => {
    const run = readRun(await withoutNavigation())
    for (const result of [...run.react, ...run.vue]) {
      expect(result.homeP99Ms).toBeGreaterThan(0)
      expect(result.postsP99Ms).toBeGreaterThan(0)
      expect(result.navFirstMs).toBeUndefined()
      expect(result.navHoverMs).toBeUndefined()
      expect(result.navSecondMs).toBeUndefined()
    }
  })

  test("reads the three navigation rows of each table", async () => {
    const text = await withoutNavigation()
    const withRows = text.replace(/^(\| SSR `\/posts`, p99 latency.*)$/gm, (line) => {
      const columns = line.split("|").length - 3
      const row = (label: string, base: number) =>
        `| ${label}median of 11 (ms) | ${Array.from({ length: columns }, (_, i) => (base + i).toLocaleString("en-US")).join(" | ")} |`
      return [line, row(NAV_FIRST, 1200), row(NAV_HOVER, 900), row(NAV_SECOND, 1000)].join("\n")
    })
    const run = readRun(withRows)
    expect(run.vue.map((r) => r.navFirstMs)).toEqual([1200, 1201, 1202])
    expect(run.react.map((r) => r.navHoverMs)).toEqual([900, 901, 902, 903, 904, 905])
    expect(run.react.map((r) => r.navSecondMs)).toEqual([1000, 1001, 1002, 1003, 1004, 1005])
    expect(run.react.every((r) => r.postsP99Ms! > 0)).toBe(true)
  })

  test("puts the newest run first and replaces a run of the same day and commit", async () => {
    const run = readRun(await readFile(README, "utf8"))
    const older = { ...run, date: "2026-01-01" }
    expect(addRun([older], run)).toEqual([run, older])
    expect(addRun([run, older], run)).toEqual([run, older])
    expect(addRun([run], older)).toEqual([run, older])
  })
})

describe("the committed history", () => {
  const read = async () => (JSON.parse(await readFile(HISTORY, "utf8")) as { runs: Run[] }).runs

  test("has a p99 for both routes in every result of every run", async () => {
    for (const run of await read())
      for (const result of [...run.react, ...run.vue]) {
        expect(result.homeP99Ms, `${run.commit} ${result.framework}`).toBeGreaterThan(0)
        expect(result.postsP99Ms, `${run.commit} ${result.framework}`).toBeGreaterThan(0)
      }
  })

  test("has the navigation of a run in all of its results or in none", async () => {
    for (const run of await read()) {
      const results = [...run.react, ...run.vue]
      const has = results.map(
        (r) => r.navFirstMs !== undefined && r.navHoverMs !== undefined && r.navSecondMs !== undefined,
      )
      expect(new Set(has).size, run.commit).toBe(1)
    }
  })

  test("keeps the navigation figures of a new run next to a past run without them", async () => {
    const [newest] = await read()
    const without = (result: Result) => {
      const copy = { ...result }
      delete copy.navFirstMs
      delete copy.navHoverMs
      delete copy.navSecondMs
      return copy
    }
    const past: Run = { ...newest!, react: newest!.react.map(without), vue: newest!.vue.map(without) }
    const run: Run = {
      ...past,
      date: "2099-01-01",
      react: past.react.map((r) => ({ ...r, navFirstMs: 1, navHoverMs: 2, navSecondMs: 3 })),
    }
    const runs = addRun([past], run)
    expect(runs.map((r) => r.date)).toEqual(["2099-01-01", past.date])
    expect(runs[0]!.react[0]!.navFirstMs).toBe(1)
    expect(runs[1]!.react[0]!.navFirstMs).toBeUndefined()
  })
})

describe("failedSection", () => {
  const section = failedSection("frameworks", new Date("2026-12-06T22:04:17Z"))

  test("says it failed in that run, carries no figures and exits 1", () => {
    expect(section.exitCode).toBe(1)
    expect(section.body).toBe(
      "## Frameworks\n\n_Failed in the run of 2026-12-06: the scenario threw before it had a table, so there are no figures. The error is in that run's log._",
    )
  })

  test("replaces the numbers of an earlier run", () => {
    const earlier = marked("frameworks", "## Frameworks\n\n| a |\n| 1,234 |")
    const next = replaceSection(earlier, section.name, section.body)
    expect(next).not.toContain("1,234")
    expect(next).toContain("Failed in the run of 2026-12-06")
  })

  test("has a title for every section", () => {
    for (const name of SECTIONS) expect(failedSection(name, new Date()).body).toMatch(/^## \S/)
  })
})

describe("machine", () => {
  test("is BENCH_MACHINE when it is set", () => {
    expect(machine({ BENCH_MACHINE: "Namespace 16 vCPU / 32 GB, Linux x64" })).toBe(
      "Namespace 16 vCPU / 32 GB, Linux x64",
    )
  })

  test("otherwise counts the CPUs and names the platform, never a model or a kernel", () => {
    expect(machine({})).toMatch(/^\d+ logical CPUs, [a-z0-9]+ [a-z0-9_]+$/)
  })
})

describe("the committed bench/README.md", () => {
  test("has each section's markers once, in the order of SECTIONS", async () => {
    const text = await readFile(README, "utf8")
    let at = -1
    for (const name of SECTIONS) {
      const start = `<!-- ${name}:start -->`
      const end = `<!-- ${name}:end -->`
      expect(text.split(start).length - 1, start).toBe(1)
      expect(text.split(end).length - 1, end).toBe(1)
      expect(text.indexOf(start), start).toBeGreaterThan(at)
      expect(text.indexOf(end), end).toBeGreaterThan(text.indexOf(start))
      at = text.indexOf(end)
    }
  })

  test("names no home directory, no root directory and no temporary directory", async () => {
    const text = await readFile(README, "utf8")
    for (const path of ["/home/", "/Users/", "/root/", "/tmp/"]) expect(text).not.toContain(path)
  })
})
