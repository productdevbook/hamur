import { expect, test } from "bun:test"
import {
  ENTRY,
  MARKDOWN_AST,
  WITHOUT_EXCERPT,
  expectDefault,
  expectExcerpt,
  expectNothing,
  expectOverrides,
  clean,
  noProseFiles,
} from "./test/support.ts"

noProseFiles()
const { ContentRenderer, ProseA } = await import("./html.ts")

const html = (props: Record<string, unknown>): string =>
  ContentRenderer(props as unknown as Parameters<typeof ContentRenderer>[0])

const OwnA = ({ href = "", children = "" }: Record<string, string | undefined>) =>
  `<a class="own" href="${href}">${children}</a>`
const OwnPre = ({ language = "", code = "", children = "" }: Record<string, string | undefined>) =>
  `<pre data-lang="${language}" data-code="${code.replace(/</g, "&lt;")}">${children}</pre>`
const OwnH1 = ({ id = "", children = "" }: Record<string, string | undefined>) =>
  `<h1 data-own id="${id}">${children}</h1>`

test("an entry renders its body in a div, with the output of MarkdownRenderer", () => {
  expectDefault(html({ value: ENTRY }))
  expectDefault(html({ value: MARKDOWN_AST, components: false }))
})

test("a ProseA from components is used for every link and a ProsePre receives language and code", () => {
  expectOverrides(html({ value: ENTRY, components: { ProseA: OwnA, ProsePre: OwnPre } }))
})

test("the exported ProseA writes an internal link as Link and an external one as a plain anchor", () => {
  const out = html({
    value: ["root", {}, ["p", {}, ["a", { href: "/blog" }, "in"], ["a", { href: "https://example.com/" }, "out"]]],
    components: { ProseA },
  })
  expect(out).toMatch(/<a\b[^>]*href="\/blog"/)
  expect(out).toContain("data-hamur-prefetch")
  expect(out).toContain('<a href="https://example.com/">out</a>')
})

test("excerpt, unwrap and tag", () => {
  expectExcerpt(html({ value: ENTRY, excerpt: true, unwrap: "p", tag: "section" }))
  expectNothing(html({ value: WITHOUT_EXCERPT, excerpt: true }))
  expectNothing(html({ value: undefined }))
})

test("a ProseH1 from components replaces only h1; every other element renders as it does without it", async () => {
  const rendered = html({ value: ENTRY, components: { ProseH1: OwnH1 } })
  expectDefault(rendered)
  expect(clean(rendered).match(/data-own/g)).toHaveLength(1)
  expect(clean(rendered)).toMatch(/<h1\b[^>]*data-own[^>]*>About<\/h1>/)
})
