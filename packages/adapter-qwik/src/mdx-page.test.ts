import { expect, test } from "bun:test"
import adapter from "./adapter.ts"

const source = { file: "/app/pages/a.mdx" }
const head = JSON.stringify({ title: "A", meta: [{ name: "description", content: "D" }] })

test("MDX keeps its JSX for the optimizer step", () => {
  expect(adapter.mdx).toMatchObject({ jsx: true, jsxImportSource: "@qwik.dev/core" })
})

test("an MDX page default-exports a component$ that writes its title and description with useHead around MDXContent", () => {
  const code = adapter.mdx!.page({ ...source, title: "A", description: "D" })
  expect(code).toContain(`import { component$ as hamurComponent$ } from "@qwik.dev/core"`)
  expect(code).toContain(`from "@hamur/adapter-qwik"`)
  expect(code).toContain(`hamurUseHead(${head});`)
  expect(code).toContain("export default hamurComponent$(")
  expect(code).toContain("<MDXContent />")
})

test("an MDX page with neither title nor description writes no head", () => {
  expect(adapter.mdx!.page(source)).not.toContain("hamurUseHead(")
})
