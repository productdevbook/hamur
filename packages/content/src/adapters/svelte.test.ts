import { expect, test } from "bun:test"
import { compileSvelte, compileSvelteModule } from "../../../adapter-svelte/src/plugin.ts"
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

Bun.plugin({
  name: "hamur-content-svelte-server",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "server"),
      loader: "js",
    }))
    build.onLoad(
      {
        filter: /(adapter-svelte[\\/]src|content[\\/]src[\\/]adapters)[\\/](test[\\/])?[^\\/]*\.svelte$/,
        namespace: "file",
      },
      async ({ path }) => ({
        contents: compileSvelte(path, await Bun.file(path).text(), "server").code,
        loader: "js",
      }),
    )
  },
})

const { render } = await import("../../../adapter-svelte/src/runtime/server.ts")
noProseFiles()
const { ContentRenderer, ProseA } = await import("./svelte.ts")
const { default: OwnA } = await import("./test/OwnA.svelte")
const { default: OwnPre } = await import("./test/OwnPre.svelte")
const { default: OwnH1 } = await import("./test/OwnH1.svelte")

const html = async (props: Record<string, unknown>): Promise<string> =>
  String((await render(renderContext(ContentRenderer, props))).body)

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
  expect(clean(out)).toMatch(/<a\b[^>]*href="https:\/\/example.com\/"[^>]*>out<\/a>/)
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
