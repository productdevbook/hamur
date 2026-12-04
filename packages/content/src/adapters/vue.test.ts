import { expect, test } from "bun:test"
import { h } from "vue"
import { render } from "../../../adapter-vue/src/runtime/server.ts"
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
const { ContentRenderer, ProseA } = await import("./vue.ts")

const html = async (props: Record<string, unknown>): Promise<string> =>
  String((await render(renderContext({ setup: () => () => h(ContentRenderer, props as never) }))).body)

const OwnA = {
  setup:
    (_props: unknown, { slots }: { slots: { default?: () => unknown } }) =>
    () =>
      h("a", { class: "own" }, slots.default?.() as never),
}
const OwnPre = {
  props: ["language", "code"],
  setup:
    (props: { language?: string; code?: string }, { slots }: { slots: { default?: () => unknown } }) =>
    () =>
      h("pre", { "data-lang": props.language, "data-code": props.code }, slots.default?.() as never),
}
const OwnH1 = {
  setup:
    (_props: unknown, { slots }: { slots: { default?: () => unknown } }) =>
    () =>
      h("h1", { "data-own": "" }, slots.default?.() as never),
}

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
  expect(out).toMatch(/<a href="https:\/\/example.com\/">out<\/a>/)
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
