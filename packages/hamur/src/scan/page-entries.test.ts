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
