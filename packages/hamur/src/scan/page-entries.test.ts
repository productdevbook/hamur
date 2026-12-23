import { describe, expect, test } from "bun:test"
import { mdxMapSource, mdxWithoutEntries } from "./entries-export.ts"
import { mdxExportNames } from "./markdown-pages.ts"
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
    expect(of("export const entries = []", "app/pages/[id].md")).toBeUndefined()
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

describe("the entries of an .mdx page", () => {
  const MDX = "app/pages/guide/[version].mdx"
  const list = [{ version: "1" }, { version: "2" }]
  const LISTED = `export const entries = [
  { version: "1" },

  { version: "2" },
]`

  test("a literal list goes on over a blank line, and its line is that of the file", () => {
    expect(of(`---\ntitle: Guide\n---\n\n${LISTED}\n\n# Guide\n`, MDX)).toEqual({ at: `${MDX}:5`, list })
    expect(of(`# Guide\r\n\r\n${LISTED.replaceAll("\n", "\r\n")}\r\n`, MDX)).toEqual({ at: `${MDX}:3`, list })
  })

  test("a handler is named by an import of an earlier statement", () => {
    expect(of(`${IMPORT}\nexport const entries = listParams\n\n# Version {props.version}\n`, MDX)).toEqual({
      at: `${MDX}:3`,
      fn: "listParams",
      from: { specifier: "#server", imported: "listParams" },
    })
  })

  test("what is neither is refused at its line", () => {
    expect(() => of("# Guide\n\nexport const entries = () => []\n", MDX)).toThrow(
      `${MDX}:3: entries must be a literal array or a handler imported from "#server"; it is a function written in the page`,
    )
  })

  test("another export that reads the list is refused", () => {
    expect(() => of(`${LISTED}\n\nexport const count = entries.length\n\n# {count}\n`, MDX)).toThrow(
      `${MDX}:1: entries is read by other code of the page, and the build keeps the list from the browser. Give what the page shows a name of its own`,
    )
  })

  test.each([
    ["a code block", `\`\`\`js\n${LISTED}\n\`\`\`\n`],
    ["a comment", `{/*\n${LISTED}\n*/}\n\n# Guide\n`],
    ["the frontmatter", '---\nentries:\n  - version: "1"\n---\n\n# Guide\n'],
    ["the text", "# Guide\n\nIts entries are below.\n"],
  ])("a list in %s is none", (_place, source) => {
    expect(of(source, MDX)).toBeUndefined()
  })

  test("what follows a comment, and a statement that never parses, is still read", () => {
    expect(of(`{/*\nexport const entries = []\n*/}\n\n${LISTED}\n`, MDX)).toEqual({ at: `${MDX}:5`, list })
    expect(mdxExportNames("export const a = () => {\n\n  return 1\n}\n\n# Text\n\nexport const b = 1\n")).toEqual([
      "a",
      "b",
    ])
    expect(mdxExportNames("export const a = [;\n\n# Text\n")).toEqual([])
  })

  test("prose that starts with import or export hides no list", () => {
    expect(of(`In this step you first\nimport the file in your page.\n\n${LISTED}\n`, MDX)).toEqual({
      at: `${MDX}:4`,
      list,
    })
  })

  test("the comments of its block go with the export, and the code beside it stays", () => {
    const left = mdxWithoutEntries(
      `import { listParams, title } from "#server"
/* secret one */
export const entries = listParams; // secret two
export const shown = [
  // secret three
  "http://text", 1]

# {shown.length} {title}
`,
    )
    expect(left).not.toMatch(/secret|entries|listParams/)
    expect(mdxExportNames(left)).toEqual(["shown"])
    expect(left).toContain('"http://text", 1]')
    expect(left).toContain('import { title } from "#server"')
  })

  test("the frontmatter stays", () => {
    const left = mdxWithoutEntries(`---\ntitle: Guide\n---\n\n${LISTED}\n\n# Guide\n`)
    expect(left).toStartWith("---\ntitle: Guide\n---\n")
    expect(left).not.toContain("version")
  })

  test("an import the text of the page uses too stays", () => {
    const page = `${IMPORT}\nexport const entries = listParams\n\n# {typeof listParams}\n`
    expect(mdxWithoutEntries(page)).toContain(IMPORT)
  })

  test("a statement after the export on its line is still one", () => {
    const left = mdxWithoutEntries(`${LISTED}; export const shown = 1\n\n# Guide\n`)
    expect(mdxExportNames(left)).toEqual(["shown"])
    expect(left).not.toContain("version")
  })

  test("a comment beside an import that goes is no text of the page", () => {
    const left = mdxWithoutEntries(
      `import { listParams } from "#server" // private note
// another note
import { title } from "./title.ts"

export const entries = listParams

# {title}
`,
    )
    expect(left).not.toMatch(/note|listParams|entries/)
    expect(left).toStartWith("export {};")
    expect(left).toContain('import { title } from "./title.ts"')
  })

  test("the text of a source map loses them as MDX and as compiled code", () => {
    const compiled = `/*@jsxRuntime automatic*/\n// { version: "3" }\n${LISTED}\nexport default () => "page";\n`
    const left = mdxMapSource(compiled)
    expect(left).not.toMatch(/version|\bentries\b/)
    expect(left).toContain("/*@jsxRuntime automatic*/")
    expect(left).toContain('export default () => "page"')
    expect(mdxMapSource(`${LISTED}\n\n# Guide\n`)).not.toMatch(/version|\bentries\b/)
    expect(mdxMapSource("# Guide\n\nIts entries are below.\n")).toBe("# Guide\n\nIts entries are below.\n")
    expect(mdxMapSource(`<script>\n${LISTED}\n</script>\n<p>{</p>\n`)).toBe("")
  })

  test("the file without them keeps each line in its place", () => {
    const text = "---\ntitle: Guide\n---\n\n@\n\n# Guide\n\nIt's 1 {props.version}.\n"
    const left = mdxWithoutEntries(text.replace("@", LISTED))
    expect(left).not.toMatch(/entries|version:/)
    expect(left.split("\n").map((line) => line.trimEnd())).toEqual(text.replace("@", "export {};\n\n\n\n").split("\n"))
    expect(mdxWithoutEntries(text)).toBe(text)
  })
})
