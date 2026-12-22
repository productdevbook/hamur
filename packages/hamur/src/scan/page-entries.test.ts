import { describe, expect, test } from "bun:test"
import { pageEntriesOf } from "./page-entries.ts"

const of = (source: string, file = "app/pages/[id].tsx") => pageEntriesOf(file, source, file)
const IMPORT = `import { listParams } from "#server";\n`

describe("the entries of a page", () => {
  test("a literal array is read as it is written, params, queries and cacheKey with it", () => {
    expect(
      of(`export const reads = {};
export const entries = [{ id: "a" }, { id: "b", page: ["1", "2"] }, { params: { id: "c" }, cacheKey: '1' }]
export default () => null`),
    ).toEqual({
      at: "app/pages/[id].tsx:2",
      list: [{ id: "a" }, { id: "b", page: ["1", "2"] }, { params: { id: "c" }, cacheKey: "1" }],
    })
    expect(of("export const entries = []")).toEqual({ at: "app/pages/[id].tsx:1", list: [] })
  })

  test("a type beside the list does not change what it holds", () => {
    const list = [{ id: "a" }]
    expect(of(`export const entries: Entry[] = [{ id: "a" }];`)).toMatchObject({ list })
    expect(of(`export const entries = [{ id: "a" }] satisfies Entry[];`)).toMatchObject({ list })
    expect(of(`export const entries = [{ id: "a" }] as const;`)).toMatchObject({ list })
  })

  test("a handler is named by the import that gives it, renamed or not", () => {
    expect(of(`${IMPORT}export const entries = listParams;`)).toEqual({
      at: "app/pages/[id].tsx:2",
      fn: "listParams",
      from: { specifier: "#server", imported: "listParams" },
    })
    expect(of(`import { listPostParams as list } from "#server";\nexport const entries = list`)).toMatchObject({
      fn: "list",
      from: { specifier: "#server", imported: "listPostParams" },
    })
  })

  test("a .vue file exports them from its plain script block", () => {
    expect(
      of(`<script lang="ts">\nexport const entries = [{ id: "a" }]\n</script>\n<template><p /></template>`, "[id].vue"),
    ).toMatchObject({ list: [{ id: "a" }] })
  })

  test("a page that only names entries has none, and neither has a Markdown page", () => {
    expect(of(`// export const entries = []\nconst text = "export const entries = []";`)).toBeUndefined()
    expect(of("const entries = [1]; export default () => entries.length")).toBeUndefined()
    expect(of("export type entries = string[];\nexport default () => null")).toBeUndefined()
    expect(of("export const entries = []", "app/pages/[id].mdx")).toBeUndefined()
  })
})

test("other code of the page that reads the list is refused, in the same block or in another", () => {
  const message =
    "entries is read by other code of the page, and the build keeps the list from the browser. Give what the page shows a name of its own"
  expect(() => of("export const entries = [{ id: 'a' }];\nexport default () => entries.length")).toThrow(
    `app/pages/[id].tsx:1: ${message}`,
  )
  const blocks = (setup: string) =>
    `<script lang="ts">\n  export const entries = [{ id: "a" }]\n</script>\n<script setup lang="ts">\n${setup}\n</script>`
  expect(() => of(blocks("const count = entries.length"), "[id].vue")).toThrow(message)
  expect(of(blocks("const count = Object.entries({}).length"), "[id].vue")).toMatchObject({ list: [{ id: "a" }] })
})

test("a script block that runs for each component is refused, with the block it goes in", () => {
  const list = 'export const entries = [{ id: "a" }]'
  const block = (tag: string) => `<script ${tag}>\n  ${list}\n</script>\n<p />`
  const component =
    "[id].svelte:2: entries is in the <script> of the component, which keeps the list in the browser's code. Write it in a <script module> block"
  for (const tag of ["", 'lang="ts"', 'lang="ts" data-module="x"'])
    expect(() => of(block(tag), "[id].svelte")).toThrow(component)
  expect(() => of(`<script module>\nexport const meta = {}\n</script>\n${block("")}`, "[id].svelte")).toThrow(
    "<script module>",
  )
  for (const written of [`${IMPORT}export const entries = listParams`, "const entries = [1]\nexport { entries }"])
    expect(() => of(`<script>\n${written}\n</script>`, "[id].svelte")).toThrow("Write it in a <script module> block")
  for (const tag of ["module", 'lang="ts" module', 'context="module" lang="ts"'])
    expect(of(block(tag), "[id].svelte")).toMatchObject({ list: [{ id: "a" }] })
  for (const tag of ["setup", 'setup lang="ts"'])
    expect(() => of(block(tag), "[id].vue")).toThrow(
      "[id].vue:2: entries is in <script setup>, which exports nothing. Write it in a <script> block beside it",
    )
})

test.each([
  ["[id].svelte", '<script module lang="ts" generics="T extends Record<string, X>">'],
  ["[id].svelte", "<script generics='T extends Record<string, X>' module lang='ts'>"],
  ["[id].vue", '<script lang="ts" generic="T extends Record<string, X>">'],
])("a tag of %s with a > in a quoted value hides neither the list nor the handler: %s", (file, tag) => {
  const block = (code: string) => `${tag}\n${code}\n</script>\n<p />`
  expect(of(block('export const entries = [{ id: "a" }]'), file)).toEqual({ at: `${file}:2`, list: [{ id: "a" }] })
  expect(of(block(`${IMPORT}export const entries = listParams`), file)).toMatchObject({ fn: "listParams" })
})

test("such a tag of the component's own script is refused all the same", () => {
  const generic = (attribute: string) => `${attribute}="T extends Record<string, X>"`
  const block = (tag: string) => `<script lang="ts" ${tag}>\nexport const entries = [{ id: "a" }]\n</script>`
  expect(() => of(block(generic("generics")), "[id].svelte")).toThrow("Write it in a <script module> block")
  expect(() => of(block(`setup ${generic("generic")}`), "[id].vue")).toThrow("is in <script setup>")
})

test("an export of entries in a block that does not parse is refused, and one in a comment, a string or the markup is none", () => {
  const block = (code: string) => `<script module>\n${code}\n</script>`
  expect(() => of(block("export const entries = [;"), "[id].svelte")).toThrow(
    "[id].svelte:2: entries is in a <script> block that does not parse: Unexpected ;. Correct the block",
  )
  const text = "export const entries = [{ id: 1 }]"
  for (const source of [
    block(`// ${text}`),
    block(`const shown = "${text}"`),
    `<pre>${text}</pre>`,
    `<!-- ${block(text)} -->`,
    block(`// ${text}\nconst broken = [;`),
  ])
    expect(of(source, "[id].svelte")).toBeUndefined()
})

describe("what is neither a literal array nor one handler", () => {
  const FIX = "Move the list to server/ and write: export const entries = listPostParams"
  const refused = (source: string): string => {
    try {
      of(source)
    } catch (error) {
      return (error as Error).message
    }
    throw new Error(`${source} was read`)
  }

  test.each([
    ["export const entries = () => []", 1, "a function written in the page"],
    ["export const entries = async () => []", 1, "a function written in the page"],
    ["export async function entries() { return [] }", 1, "a function written in the page"],
    ["const rows = [];\nexport const entries = rows", 2, "rows, which the page does not import"],
    [`import * as server from "#server";\nexport const entries = server`, 2, 'everything "#server" exports'],
    ["const id = pick();\nexport const entries = [{ id }]", 2, "a list that holds id"],
    [`${IMPORT}export const entries = [{ id: listParams() }]`, 2, "a list that holds listParams()"],
    [`${IMPORT}export const entries = listParams()`, 2, "listParams()"],
    [`export { entries } from "./shared.ts"`, 1, 're-exported from "./shared.ts"'],
    ["const entries = [];\nexport { entries }", 2, "not written as export const entries = …"],
  ])("%s", (source, line, found) => {
    expect(refused(source)).toContain(
      `app/pages/[id].tsx:${line}: entries must be a literal array or a handler imported from "#server"; it is ${found}. ${FIX}`,
    )
  })
})
