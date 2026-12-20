import { describe, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { addRun, readRun } from "./history.ts"
import { failedSection, machine, README, replaceSection, SECTIONS } from "./readme.ts"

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

  test("puts the newest run first and replaces a run of the same day and commit", async () => {
    const run = readRun(await readFile(README, "utf8"))
    const older = { ...run, date: "2026-01-01" }
    expect(addRun([older], run)).toEqual([run, older])
    expect(addRun([run, older], run)).toEqual([run, older])
    expect(addRun([run], older)).toEqual([run, older])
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
