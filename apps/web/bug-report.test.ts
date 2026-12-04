import { expect, test } from "bun:test"
import { join } from "node:path"
import { BUG_FIELDS, formatBugReport, MAX_LINK, MAX_TITLE, type BugReport } from "./lib/bug-report.ts"

const REPORT: BugReport = {
  title: "useData() is undefined & empty",
  adapter: "react 0.0.2",
  preset: "bun",
  runtime: "1.4.5",
  info: "Hamur  0.0.2",
  reproduction: "1. Add `app/pages/a.tsx`\n2. Open /a?x=1#top",
}

const form = Bun.YAML.parse(await Bun.file(join(import.meta.dir, "../../.github/ISSUE_TEMPLATE/bug.yml")).text()) as {
  body: Array<{ type: string; id: string; attributes: { label: string } }>
}
const fields = form.body.filter(({ type }) => type !== "markdown")

test("the fields are those of the issue form", () => {
  expect(Object.entries<string>(BUG_FIELDS)).toEqual(
    fields.map(({ id, attributes }): [string, string] => [id, attributes.label]),
  )
})

test("the link fills the title and every field of the form", () => {
  const { link, paste } = formatBugReport(REPORT)
  const url = new URL(link)
  expect(url.origin + url.pathname).toBe("https://github.com/productdevbook/hamur/issues/new")
  expect(Object.fromEntries(url.searchParams)).toEqual({ template: "bug.yml", ...REPORT })
  expect(paste).toEqual([])
})

test("a field that is too long for the link is left to paste, and stays in the text", () => {
  const reproduction = "line\n".repeat(2000)
  const { link, text, paste } = formatBugReport({ ...REPORT, reproduction })
  expect(link.length).toBeLessThanOrEqual(MAX_LINK)
  expect(Object.keys(Object.fromEntries(new URL(link).searchParams))).toEqual([
    "template",
    "title",
    "adapter",
    "preset",
    "runtime",
    "info",
  ])
  expect(paste).toEqual(["Reproduction"])
  expect(text).toContain(reproduction)
})

test("the longest title alone fits the link", () => {
  const long = "ş€".repeat(MAX_LINK)
  const title = "€".repeat(MAX_TITLE)
  const report = { title, adapter: long, preset: long, runtime: long, info: long, reproduction: long }
  expect(formatBugReport(report).link.length).toBeLessThanOrEqual(MAX_LINK)
})

test("the text has the headings of the form, and hamur info in a block its own fence cannot end", () => {
  const { text } = formatBugReport({ ...REPORT, info: "```text\nHamur  0.0.2\n```" })
  expect([...text.matchAll(/^### .+$/gm)].map(([heading]) => heading)).toEqual(
    Object.values(BUG_FIELDS).map((label) => `### ${label}`),
  )
  expect(text).toContain("````text\n```text\nHamur  0.0.2\n```\n````")
})
