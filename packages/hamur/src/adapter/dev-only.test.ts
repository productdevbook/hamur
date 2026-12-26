import { expect, test } from "bun:test"
import { dropDevOnly } from "./dev-only.ts"

const REACT = "@hamur/adapter-react"

test("markup: the children go, the fallback prop and the line count stay", () => {
  const source = [
    `import { DevOnly } from "${REACT}";`,
    `import { Debug } from "./Debug";`,
    `export default () => (`,
    `  <DevOnly fallback={<b>no</b>}>`,
    `    <Debug note="don't" />`,
    `  </DevOnly>`,
    `);`,
  ].join("\n")
  const out = dropDevOnly(source, REACT, "markup")
  expect(out).not.toContain("Debug")
  expect(out).not.toContain("don't")
  expect(out).toContain(`<DevOnly fallback={<b>no</b>}>`)
  expect(out.split("\n")).toHaveLength(source.split("\n").length)
})

test("markup: a nested DevOnly, an alias and a self-closing element", () => {
  const source = [
    `import { DevOnly as Dev } from "${REACT}";`,
    `export const a = <Dev><Dev>inner</Dev>outer</Dev>;`,
    `export const b = <Dev fallback="x" />;`,
  ].join("\n")
  const out = dropDevOnly(source, REACT, "markup")
  expect(out).toContain(`export const a = <Dev></Dev>;`)
  expect(out).toContain(`<Dev fallback="x" />`)
})

test("markup: an import another part of the module still uses stays", () => {
  const source = [
    `import { DevOnly } from "${REACT}";`,
    `import Panel, { other } from "./Panel";`,
    `export default () => <DevOnly><Panel /></DevOnly>;`,
    `export const x = other;`,
  ].join("\n")
  const out = dropDevOnly(source, REACT, "markup")
  expect(out).toContain(`import { other } from "./Panel";`)
  expect(out).not.toContain("<Panel")
})

test("markup: a module that does not import DevOnly from the adapter is left alone", () => {
  const source = `import { DevOnly } from "./mine";\nexport default () => <DevOnly>x</DevOnly>;`
  expect(dropDevOnly(source, REACT, "markup")).toBe(source)
})

test("call: the first argument becomes undefined and its imports go", () => {
  const html = "@hamur/adapter-html"
  const source = [
    `import { DevOnly } from "${html}";`,
    `import { panel } from "./panel.ts";`,
    `export default () => DevOnly(() => panel("a, b"), { fallback: "no" });`,
  ].join("\n")
  const out = dropDevOnly(source, html, "call")
  expect(out).toContain(`DevOnly(undefined, { fallback: "no" })`)
  expect(out).not.toContain("panel")
})

test("call: a single argument", () => {
  const html = "@hamur/adapter-html"
  const out = dropDevOnly(
    `import { DevOnly } from "${html}";\nexport default () => DevOnly(() => "marker");`,
    html,
    "call",
  )
  expect(out).toContain(`DevOnly(undefined)`)
  expect(out).not.toContain("marker")
})

test("markup leaves a literal example intact and ignores closing tags inside expressions", () => {
  const source = `import { DevOnly } from "${REACT}";
 const text = "<DevOnly>hello</DevOnly>";
 const dev = <DevOnly>{"</DevOnly>"}hidden</DevOnly>;`
  const code = dropDevOnly(source, REACT, "markup")
  expect(code).toContain('"<DevOnly>hello</DevOnly>"')
  expect(code).toContain("const dev = <DevOnly></DevOnly>;")
})
