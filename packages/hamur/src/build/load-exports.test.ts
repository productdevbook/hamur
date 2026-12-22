import { expect, test } from "bun:test"
import { removeBuildExports, removePageEntries } from "./load-exports.ts"

test("a file without entries or dynamicParams is left alone", () => {
  expect(removeBuildExports(`export const load = () => 1;\n`, false)).toBeUndefined()
  expect(removeBuildExports(`// entries\nexport const load = () => "entries";\n`, false)).toBeUndefined()
})

test("an arrow, a function and a typed export of entries are removed with the imports only they used", () => {
  const arrow = removeBuildExports(
    `import { list } from "#server";\nimport { keep } from "./keep";\nexport const entries = async () => (await list()).map((slug) => ({ slug }));\nexport const load = () => keep;\n`,
    false,
  )!
  expect(arrow).not.toContain("entries")
  expect(arrow).not.toContain("#server")
  expect(arrow).toContain(`import { keep } from "./keep";`)
  expect(arrow).toContain("export const load = () => keep;")

  const declared = removeBuildExports(
    `import { list } from "./list";\nexport async function entries(ctx: { parent?: Record<string, string> }): Promise<{ slug: string }[]> {\n  return (await list()).map((slug) => ({ slug }));\n}\nexport const load = () => 1;\n`,
    false,
  )!
  expect(declared).not.toContain("entries")
  expect(declared).not.toContain("./list")
  expect(declared).toContain("export const load = () => 1;")

  const typed = removeBuildExports(
    `export const entries: () => { slug: string }[] = () => [{ slug: "a;b" }, { slug: \`}\` }];\nexport const load = () => 1;\n`,
    false,
  )!
  expect(typed).not.toContain("entries")
  expect(typed).toContain("export const load = () => 1;")
})

test("a multi-line initializer ends at its own statement", () => {
  const out = removeBuildExports(
    `export const entries = () =>\n  [\n    { slug: "a" },\n  ]\n    .map((x) => x);\nexport const dynamicParams = false\nexport const load = () => 1;\n`,
    false,
  )!
  expect(out).not.toContain("slug")
  expect(out).not.toContain("dynamicParams")
  expect(out).toContain("export const load = () => 1;")
})

test("an export list loses the names, and disappears when none is left", () => {
  const some = removeBuildExports(
    `const entries = () => [];\nconst load = () => 1;\nexport { entries as entries, load };\n`,
    false,
  )!
  expect(some).toContain("export { load }")
  expect(
    removeBuildExports(`const found = () => [];\nexport { found as entries };\nexport const load = () => 1;\n`, false),
  ).not.toContain("export {")
})

test("the entries of a page go from the client build with the import only they used, the list or the handler", () => {
  const handler = removePageEntries(
    `import { getPost, listParams } from "#server";\nimport { other } from "./other.ts";\nexport const entries = listParams;\nexport const reads = { post: read(getPost) };\nexport default () => other;\n`,
    false,
  )!
  expect(handler).not.toContain("entries")
  expect(handler).not.toContain("listParams")
  expect(handler).toContain("getPost")
  expect(handler).toContain('import { other } from "./other.ts"')

  const list = removePageEntries(
    `export const entries = [\n  { slug: "secret-a" },\n  { slug: "secret-b" },\n] satisfies Entries<"blog-slug">\nexport default () => <p>text</p>\n`,
    true,
  )!
  expect(list).not.toContain("entries")
  expect(list).not.toContain("secret")
  expect(list).toContain("export default () => <p>text</p>")
})

test("a page whose own code names its entries keeps the declaration without the export; a key of that name is no use", () => {
  const used = removePageEntries(
    `export const entries = [{ slug: "a" }];\nexport default () => entries.length;\n`,
    false,
  )!
  expect(used).toContain(`const entries = [{ slug: "a" }]`)
  expect(used).not.toContain("export const entries")
  const key = removePageEntries(
    `export const entries = [{ slug: "secret" }];\nexport default () => ({ entries: 1, text: "entries" });\n`,
    false,
  )!
  expect(key).not.toContain("secret")
  expect(key).toContain("({ entries: 1")
})

test("a page without an entries export is left alone", () => {
  expect(removePageEntries(`const entries = [1];\nexport default () => entries;\n`, false)).toBeUndefined()
  expect(removePageEntries(`export default () => "entries";\n`, false)).toBeUndefined()
})
