import { expect, test } from "bun:test"
import { createComponent, merge, type Component } from "solid-js"
import { dynamic } from "@solidjs/web"
import { render } from "../../../adapter-solid/src/runtime/server.ts"
import {
  ENTRY,
  MARKDOWN_AST,
  WITHOUT_EXCERPT,
  expectDefault,
  expectExcerpt,
  expectNothing,
  expectOverrides,
  renderContext,
  clean,
  noProseFiles,
} from "./test/support.ts"

noProseFiles()
const { ContentRenderer, ProseA } = await import("./solid.ts")

const html = async (props: Record<string, unknown>): Promise<string> =>
  String((await render(renderContext(ContentRenderer, props))).body)

const element = (tag: string) => dynamic(() => tag, { static: true }) as Component<Record<string, unknown>>
const [A, Pre, H1] = [element("a"), element("pre"), element("h1")]
const OwnA = (props: Record<string, unknown>) => createComponent(A, merge({ class: "own" }, props))
const OwnPre = (props: Record<string, unknown>) =>
  createComponent(Pre, {
    "data-lang": props.language,
    "data-code": props.code,
    get children() {
      return props.children
    },
  })
const OwnH1 = (props: Record<string, unknown>) => createComponent(H1, merge({ "data-own": "" }, props))

test("an entry renders its body in a div, with the output of MarkdownRenderer", async () => {
  expectDefault(await html({ value: ENTRY }))
  expectDefault(await html({ value: MARKDOWN_AST, components: false }))
})

test("a ProseA from components is used for every link and a ProsePre receives language and code", async () => {
  expectOverrides(await html({ value: ENTRY, components: { ProseA: OwnA, ProsePre: OwnPre } }))
})

test("the exported ProseA writes an internal link as Link and an external one as a plain anchor", async () => {
  const out = await html({
    value: ["root", {}, ["p", {}, ["a", { href: "/blog" }, "in"], ["a", { href: "https://example.com/" }, "out"]]],
    components: { ProseA },
  })
  expect(out).toMatch(/<a\b[^>]*href="\/blog"/)
  expect(out).toContain("data-hamur-prefetch")
  expect(out).toMatch(/<a\b[^>]*href="https:\/\/example.com\/"[^>]*>out<\/a>/)
})

test("excerpt, unwrap and tag", async () => {
  expectExcerpt(await html({ value: ENTRY, excerpt: true, unwrap: "p", tag: "section" }))
  expectNothing(await html({ value: WITHOUT_EXCERPT, excerpt: true }))
  expectNothing(await html({ value: undefined }))
})

test("a ProseH1 from components replaces only h1; every other element renders as it does without it", async () => {
  const rendered = await html({ value: ENTRY, components: { ProseH1: OwnH1 } })
  expectDefault(rendered)
  expect(clean(rendered).match(/data-own/g)).toHaveLength(1)
  expect(clean(rendered)).toMatch(/<h1\b[^>]*data-own[^>]*>About<\/h1>/)
})
