import { expect, test } from "bun:test"
import adapter from "./adapter.ts"

const source = { file: "/app/pages/a.mdx" }
const head = JSON.stringify({ title: "A", meta: [{ name: "description", content: "D" }] })

test("MDX compiles to the adapter's JSX runtime", () => {
  expect(adapter.mdx).toMatchObject({ jsxImportSource: "@hamur/adapter-vue" })
})

test("an MDX page writes its title and description with useHead around MDXContent", () => {
  const code = adapter.mdx!.page({ ...source, title: "A", description: "D" })
  expect(code).toContain(`from "@hamur/adapter-vue"`)
  expect(code).toContain(`hamurUseHead(${head});`)
  expect(code).toContain("export default hamurDefineComponent")
  expect(code).toContain("MDXContent")
})

test("an MDX page with neither title nor description writes no head", () => {
  expect(adapter.mdx!.page(source)).not.toContain("hamurUseHead(")
})

test("an MDX page passes its props to MDXContent", () => {
  expect(adapter.mdx!.page(source)).toContain("(MDXContent, attrs)")
})
