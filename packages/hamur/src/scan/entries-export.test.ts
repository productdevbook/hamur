import { describe, expect, test } from "bun:test"
import { holdsList, readsEntries, sourceWithoutEntries, withoutEntries } from "./entries-export.ts"

const COMPONENT = "export default () => <p>text</p>;"
const linesOf = (code: string) => code.split("\n").length

describe("a page without its entries", () => {
  test.each([
    ["at the start of a line", `export const entries = [{ slug: "secret" }];`],
    ["indented", `    export const entries = [{ slug: "secret" }];`],
    ["after a comment on its line", `/* the paths */ export const entries = [{ slug: "secret" }];`],
    ["after a commented one", `// export const entries = [];\nexport const entries = [{ slug: "secret" }];`],
    ["over several lines", `export const entries = [\n  { slug: "secret" },\n\n  { slug: "other secret" },\n];`],
    ["satisfies without a semicolon", `export const entries = [\n  { slug: "secret" },\n] satisfies Entries<"slug">`],
    ["as const without a semicolon", `export const entries = [{ slug: "secret" }] as const`],
    ["typed, the list on the next line", `export const entries: Array<{ slug: string; }> =\n  [{ slug: "secret" }]`],
    ["with what ends a statement in a string", `export const entries = [{ slug: "secret];\\n" }, { slug: '}' }]`],
    ["split over lines and comments", `export /* a */ const // b\n  entries\n  = [{ slug: "secret" }] // c`],
    ["empty", "export const entries = []"],
  ])("%s", (_name, statement) => {
    const code = `import { other } from "./other.ts";\n${statement}\nexport const meta = { title: other };\n${COMPONENT}\n`
    const found = withoutEntries(code, "tsx")!
    expect(found.read).toBe(false)
    expect(found.code).not.toMatch(/secret|^(?!\s*\/\/).*\bentries\b/m)
    expect(found.code).toContain('import { other } from "./other.ts";')
    expect(found.code).toContain(`export const meta = { title: other };\n${COMPONENT}\n`)
    expect(linesOf(found.code)).toBe(linesOf(code))
  })

  test("the import only it used goes with it, and no line below moves", () => {
    const code = `import {\n  getPost,\n  listParams,\n} from "#server";\nexport const entries = listParams\nexport const reads = { post: read(getPost) };\n${COMPONENT}`
    const found = withoutEntries(code, "tsx")!
    expect(found.code).not.toContain("listParams")
    expect(found.code).toContain("getPost")
    expect(found.code.split("\n").slice(5)).toEqual(code.split("\n").slice(5))
    const alone = withoutEntries(
      `import { listParams } from "#server";\nexport const entries = listParams;\n${COMPONENT}`,
      "tsx",
    )!
    expect(alone.code).not.toContain("#server")
  })

  test("compiled code that hands every binding on keeps the name, without a value", () => {
    const found = withoutEntries(
      `export const entries = [{ slug: "secret" }];\nexport default { setup() { const returned = { entries, other: 1 }; return returned } };`,
      "ts",
    )!
    expect(found.read).toBe(true)
    expect(found.code).toStartWith("var entries;")
    expect(found.code).not.toContain("secret")
    expect(found.code).toContain("const returned = { entries, other: 1 }")
  })

  test("a page that exports none is left as it is", () => {
    for (const code of [
      "const entries = [1];\nexport default () => entries;",
      'export default () => "export const entries = []";',
      "export default () => Object.entries({});",
    ])
      expect(withoutEntries(code, "ts")).toEqual({ code, read: false })
  })

  test("a form that cannot be taken out whole is refused, and code that does not parse throws", () => {
    expect(withoutEntries("export const entries = [1], other = 2;\nexport default other;", "ts")).toBeUndefined()
    expect(withoutEntries("const entries = [1];\nexport { entries };\nexport default 1;", "ts")).toBeUndefined()
    expect(() => withoutEntries("export const entries = [1;", "ts")).toThrow()
  })
})

test("a name inside a function, a key and a property are no read of entries", () => {
  expect(readsEntries("export default () => entries.length;", "ts")).toBe(true)
  expect(readsEntries("export default () => ({ entries });", "ts")).toBe(true)
  expect(readsEntries("export default (entries: string[]) => entries.length;", "ts")).toBe(false)
  expect(readsEntries("export default () => ({ entries: 1, text: Object.entries({}) });", "ts")).toBe(false)
})

describe("the text of a file in a source map", () => {
  const sfc = (script: string) =>
    `<script lang="ts">\n${script}\n</script>\n<script setup lang="ts">\nconst shown = 1\n</script>\n<template><p>{{ shown }} entries</p></template>\n`

  test("a .vue or .svelte file loses the statement in its script block, and keeps its lines", () => {
    const source = sfc(`  export const entries = [\n    { slug: "secret" },\n  ] satisfies Entries<"slug">`)
    const text = sourceWithoutEntries(source, undefined)
    expect(text).not.toContain("secret")
    expect(text).toContain("const shown = 1")
    expect(text).toContain("<p>{{ shown }} entries</p>")
    expect(linesOf(text)).toBe(linesOf(source))
  })

  test("a text it cannot be taken out of is empty", () => {
    expect(sourceWithoutEntries(sfc(`const entries = [{ slug: "secret" }]\nexport { entries }`), undefined)).toBe("")
    expect(sourceWithoutEntries(`export const entries = [{ slug: "secret" }`, "ts")).toBe("")
  })
})

test("a list is found however it is quoted and spaced", () => {
  const list = [{ slug: "a", page: ["1", "2"] }, { slug: "b" }]
  expect(holdsList("const rows = [\n  { slug: 'a', page: ['1', '2',] },\n  { 'slug': \"b\" },\n]", list)).toBe(true)
  expect(holdsList('const rows = [{ slug: "a" }]', list)).toBe(false)
  expect(holdsList("const rows = []", [])).toBe(false)
})
