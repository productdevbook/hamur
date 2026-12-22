import { expect, test } from "bun:test"
import { removeBuildExports } from "./load-exports.ts"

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
