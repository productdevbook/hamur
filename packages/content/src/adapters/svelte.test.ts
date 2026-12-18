import { expect, test } from "bun:test"
import { compileSvelte, compileSvelteModule } from "../../../adapter-svelte/src/plugin.ts"
import {
  ENTRY,
  MARKDOWN_AST,
  WITHOUT_EXCERPT,
  expectDefault,
  expectEditMarks,
  expectNoEditMarks,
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
const { default: EditH1 } = await import("./test/EditH1.svelte")

const html = async (props: Record<string, unknown>, options?: { preview?: boolean | "query" }): Promise<string> =>
  String((await render(renderContext(ContentRenderer, props, options))).body)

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

test("under draft mode the wrapper and each block carry data-hamur-edit, and nothing else changes", async () => {
  const preview = await html({ value: ENTRY }, { preview: true })
  expectEditMarks(preview)
  expectNoEditMarks(await html({ value: ENTRY }), preview)
})

test("?preview=true without a draft request writes no edit marks", async () => {
  const query = await html({ value: ENTRY }, { preview: "query" })
  expect(query).not.toContain("data-hamur-edit")
  expect(clean(query)).toBe(clean(await html({ value: ENTRY })))
})

test("an excerpt, an AST and an unwrapped body have no block marks under draft mode", async () => {
  expect(await html({ value: ENTRY, excerpt: true }, { preview: true })).not.toContain("data-hamur-edit")
  expect(await html({ value: MARKDOWN_AST }, { preview: true })).not.toContain("data-hamur-edit")
  const unwrapped = await html({ value: ENTRY, unwrap: "p" }, { preview: true })
  expect(unwrapped.match(/data-hamur-edit/g)).toHaveLength(1)
})

test("editAttrs is the mark under draft mode and empty otherwise", async () => {
  const mark = async (options?: { preview?: boolean | "query" }) =>
    String((await render(renderContext(EditH1, undefined, options))).body)
  expect(await mark({ preview: true })).toContain('<h1 data-hamur-edit="posts/a#title">T</h1>')
  expect(await mark()).toContain("<h1>T</h1>")
  expect(await mark({ preview: "query" })).toContain("<h1>T</h1>")
})

test("a ProseH1 from components replaces only h1; every other element renders as it does without it", async () => {
  const rendered = await html({ value: ENTRY, components: { ProseH1: OwnH1 } })
  expectDefault(rendered)
  expect(clean(rendered).match(/data-own/g)).toHaveLength(1)
  expect(clean(rendered)).toMatch(/<h1\b[^>]*data-own[^>]*>About<\/h1>/)
})
