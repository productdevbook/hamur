import { expect, test } from "bun:test"
import { join } from "node:path"
import { mdxWithoutEntries } from "./entries-export.ts"
import { mdxEsm, mdxScript } from "./markdown-pages.ts"

interface MdNode {
  type: string
  position: { start: { line: number }; end: { line: number } }
  children?: MdNode[]
}

const FIXTURE = join(import.meta.dir, "../../../../tests/fixtures/mdx-core")
const { compile } = (await import(Bun.resolveSync("@mdx-js/mdx", FIXTURE))) as {
  compile(source: string, options: Record<string, unknown>): Promise<unknown>
}

/** The lines of each block of ESM MDX itself reads in `source`. */
async function readByMdx(source: string): Promise<number[][]> {
  const found: number[][] = []
  const visit = ({ type, position, children }: MdNode): void => {
    if (type === "mdxjsEsm") found.push([position.start.line - 1, position.end.line])
    children?.forEach(visit)
  }
  await compile(source, { remarkPlugins: [() => visit] })
  return found
}

const FILES: Array<[name: string, source: string]> = [
  ["plain", "export const v = 1\n\n# T\n"],
  ["blank in", "export const a = [\n  1,\n\n  2,\n]\n\n# T\n"],
  ["prose", "In this step you first\nimport the file in your page.\n\nexport const v = 1\n"],
  ["under para", "Text\nexport const v = 1\n"],
  ["lazy item", "- one\nexport two things\n\nexport const v = 1\n"],
  ["lazy quote", "> one\nimport two things\n\nexport const v = 1\n"],
  ["item then esm", "- # one\nexport const v = 1\n"],
  ["after heading", "# T\nexport const v = 1\n"],
  ["after setext", "T\n===\nexport const v = 1\n"],
  ["after setext 2", "T\n--\nexport const v = 1\n"],
  ["lazy setext", "> T\n===\nexport const v = 1\n"],
  ["after break", "***\nexport const v = 1\n"],
  ["break in para", "T\n***\nexport const v = 1\n"],
  ["fence", "```js\nexport const v = 1\n```\n\nexport const v = 1\n"],
  ["after fence", "```js\nx\n```\nexport const v = 1\n"],
  ["fence 4", "    ```js\nexport const v = 1\n    ```\n\nexport const v = 1\n"],
  ["fence 4close", "```js\nexport const v = 1\n      ```\n\nexport const v = 1\n"],
  ["tilde", "~~~ a`b\nexport const v = 1\n\n~~~\nexport const v = 1\n"],
  ["long fence", "````\n```\nexport const v = 1\n````\n\nexport const v = 1\n"],
  ["inline ticks", "```a``` is code\n\nexport const v = 1\n"],
  ["item fence", "- ```js\n  x\nexport const v = 1\n"],
  ["item fence 2", "- a\n\n  ```js\n\n  export a\n\n  ```\n\nexport const v = 1\n"],
  ["quote fence", "> ```js\n> x\nexport const v = 1\n"],
  ["fence in para", "T\n```js\nexport const v = 1\n```\n\nexport const v = 1\n"],
  ["tpl jsx", "<Code code={`\nimport a from 'a'\n`} />\n\nexport const v = 1\n"],
  ["tpl jsx blank", "<Code code={`\n\nimport a from 'a'\n\n`} />\nexport const v = 1\n"],
  ["jsx text", "<Box>\n\nexport const v = 1\n\n</Box>\n"],
  ["jsx adj", "<Box />\nexport const v = 1\n"],
  ["jsx in para", "T\n<Box />\nexport const v = 1\n"],
  ["jsx inline", "<b>x</b> y\nexport const v = 1\n"],
  ["jsx same", "<b>{1}</b>\nexport const v = 1\n"],
  ["jsx multi attr", '<Box\n  a="import x"\n  b={1 > 0}\n  c={() => 2}\n>\nexport const v = 1\n\n</Box>\n'],
  ["jsx str line", '<Box a="\nimport a from b\n" />\n\nexport const v = 1\n'],
  ["fragment", "<>\nexport const v = 1\n\n</>\n"],
  ["comment", "{/*\nexport const v = 1\n*/}\n\nexport const v = 1\n"],
  ["comment quote", "{/* it's */}\nexport const v = 1\n"],
  ["expr", "{[1].map((x) => <p key={x}>it's {x}</p>)}\nexport const v = 1\n"],
  ["expr tpl", "{`\nimport a\n\n`}\nexport const v = 1\n"],
  ["expr text", "{1} text\nexport it\n\nexport const v = 1\n"],
  ["expr multi text", "{\n1} text\nexport it\n\nexport const v = 1\n"],
  ["reexport", 'import { a } from "a"\n\nexport { a }\n\nexport const v = 1\n'],
  ["reexport 2", 'import { a } from "a"\nexport { a as b }\nexport const v = 1\n'],
  ["fn", "export const F = () => (\n  <p>\n\n    it's\n\n  </p>\n)\n\nexport const v = 1\n"],
  ["jsx bare", "export const F = () => <p>\n\n it's\n\n</p>\n\nexport const v = 1\n"],
  ["tpl", "export const t = `\n\n# not\n\nimport x\n\n`\n\nexport const v = 1\n"],
  ["comment in", "export const t = 1 /* a\n\nimport b\n\n*/\n\nexport const v = 1\n"],
  ["eq", "export const t =\n\n  1\n\nexport const v = 1\n"],
  ["indented", "  export const v = 1\n\nexport const v = 1\n"],
  ["no space", 'import("x")\n\nexport{a}\n\nexport const v = 1\n'],
  ["item empty", "-\nexport const v = 1\n"],
  ["item blank", "- a\n\nexport const v = 1\n"],
  ["item nest", "- a\n  - b\nexport c\n\nexport const v = 1\n"],
  ["ordered", "T\n2. # x\nexport c\n\nexport const v = 1\n"],
  ["ordered 1", "T\n1. # x\nexport const v = 1\n"],
  ["item para", "T\n- # x\nexport const v = 1\n"],
  ["definition", "[a]: /b\nexport c\n\nexport const v = 1\n"],
  ["table", "| a |\n| - |\nexport c\n\nexport const v = 1\n"],
  ["tab", "-\ta\n\n\tb\nexport c\n\nexport const v = 1\n"],
  ["esm lines", 'import a from "a"\nexport const v = 1\n// c\nexport const b = 1\n'],
  ["crlf", "T\r\nexport c\r\n\r\nexport const v = [\r\n\r\n]\r\n"],
  ["wide", "-     a\nexport c\n\nexport const v = 1\n"],
  ["quote jsx", "> <Box />\nexport const v = 1\n"],
  ["item jsx", "- <Box\n    a={1}\n  />\nexport const v = 1\n"],
  ["item expr", "- {\n  1}\nexport const v = 1\n"],
  ["heading hash", "#nospace\nexport c\n\nexport const v = 1\n"],
  ["hash in para", "T\n# H\nexport const v = 1\n"],
  ["html", "a <br/>\nexport c\n\nexport const v = 1\n"],
  ["regex", "{/[}]/.source}\nexport const v = 1\n"],
  ["trail", "<A />   \nexport const v = 1\n"],
  ["break stars", "* * *\nexport const v = 1\n"],
  ["item break", "- * * *\nexport const v = 1\n"],
  ["space blank", "export const v = [\n   \n]\n\t\nexport const c = 1\n"],
  ["close tag", "<A>\n  x\n</A>\nexport const v = 1\n"],
  ["definition line", "[a]: /b\n===\nexport c\n\nexport const v = 1\n"],
  ["empty item blank", "-\n\n  ```\nexport const v = 1\n"],
  ["empty item body", "-\n  a\nexport c\n\nexport const v = 1\n"],
  ["late empty item", "T\n-  \nexport const v = 1\n"],
  ["empty star", "T\n*\nexport c\n\nexport const v = 1\n"],
]

test.each(FILES)("the ESM of an MDX file starts and ends where MDX reads it: %s", async (_name, source) => {
  expect(mdxEsm(source).blocks.map(({ start, end, parsed }) => (parsed ? [start, end] : []))).toEqual(
    await readByMdx(source),
  )
})

test("a block that does not parse hides no other", () => {
  const source = "export const a = [;\n\nimport the file\n\nexport const b = 1\n"
  expect(mdxEsm(source).blocks).toEqual([
    { start: 0, end: 1, parsed: false },
    { start: 2, end: 3, parsed: false },
    { start: 4, end: 5, parsed: true },
  ])
  expect(mdxScript(source)).toBe("\n\n\n\nexport const b = 1\n")
})

test("a statement over many blank lines is read whole, and so is what follows many that never end", () => {
  const lines = "a line of text\n\n".repeat(1000)
  expect(mdxEsm(`export const a = \`\n${lines}\`\n`).blocks).toEqual([{ start: 0, end: 2002, parsed: true }])
  expect(mdxEsm(`export const a = [\n${"  1,\n\n".repeat(1000)}]\n`).blocks).toEqual([
    { start: 0, end: 2002, parsed: true },
  ])
  const { blocks } = mdxEsm(`${"import it now\n\n".repeat(1000)}export const b = 1\n`)
  expect(blocks.filter(({ parsed }) => parsed)).toEqual([{ start: 2000, end: 2001, parsed: true }])
})

/** How an adapter has MDX compile, by the calls or the JSX it writes. */
const RUNTIMES = [
  { jsxImportSource: "react" },
  { jsxImportSource: "preact", development: true },
  { jsxImportSource: "@hamur/adapter-vue" },
  { jsx: true },
  { jsx: true, jsxImportSource: "@qwik.dev/core" },
]

const LISTS = [
  'export const entries = [{ id: "private" }]',
  'export const entries = [\n  // private\n  { id: "a" },\n\n  { id: "b" },\n]',
  'import { list } from "#server" // private\n\nexport const entries = list',
  'import { list } from "#server"\n// private\nimport { k } from "k"\nexport const entries = list // private',
  'import { list } from "#server"\n// private\n/* private */ import k from "k"\n\nexport const entries = list',
  'export const b = 1; export const entries = [\n\n{ id: "a" }]\n// private\nexport const c = 2',
]

async function rendered(source: string, options: Record<string, unknown>): Promise<string> {
  const code = String(await compile(source, options))
  return code.slice(code.indexOf("function _createMdxContent")).replace(/\bentries\b/g, "another")
}

/** Asserts that `page` without its `entries` renders what it does with a constant of another name there. */
async function sameWithout(page: string, runtimes = RUNTIMES): Promise<void> {
  const left = mdxWithoutEntries(page)
  for (const options of runtimes)
    expect({ page, code: left && (await rendered(left, options)) }).toEqual({
      page,
      code: await rendered(page.replace(/\bentries\b/g, "another"), options),
    })
}

test.each(LISTS)("a page renders the same without its entries, whatever stands around them: %j", async (list) => {
  const around = [
    ["", ""],
    ["- a\n\n", "\n\n- b"],
    ["1. a\n\n", "\n\n2. b"],
    ["> a\n\n", "\n\n> b"],
    ["# T\n", "\n\n# U"],
    ["Text\n\n", "\n\nText {1}"],
    ["<Box>\n\n", "\n\n</Box>"],
  ]
  for (const [before, after] of around) {
    await sameWithout(`${before}${list}${after}\n`)
    expect(mdxWithoutEntries(`${before}${list}${after}\n`)).not.toMatch(/private|\bentries\b/)
  }
})

test.each(FILES)("a page renders the same without its entries: %s", async (_name, source) => {
  await sameWithout(source.replace(/export const v = /g, "export const entries = "))
  await sameWithout(`${LISTS[2]}\n\n${source}`)
})

test("a page of any lines renders the same without its entries", async () => {
  const lines = `Text||||# H|- a|- |  b|\`\`\`|> q|<Box />|{/* c */}|{1}|---|***|===|1. x|3. y|- <Box />|\ta|- - x|> - y|[a]: b|// text`
  const parts = lines.split("|")
  let state = 7
  const upTo = (most: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor((state / 2 ** 32) * most)
  }
  const some = () => Array.from({ length: upTo(5) }, () => parts[upTo(parts.length)]).join("\n")
  let compared = 0
  for (let round = 0; round < 400; round++) {
    const page = `\n${some()}\n${LISTS[upTo(LISTS.length)]}\n${some()}\n`
    const options = RUNTIMES[round % RUNTIMES.length]!
    const compiles = await rendered(page, options).then(
      () => true,
      () => false,
    )
    if (!compiles) continue
    compared++
    await sameWithout(page, [options])
  }
  expect(compared).toBeGreaterThan(100)
}, 60_000)
