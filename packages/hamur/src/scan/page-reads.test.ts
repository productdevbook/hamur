import { describe, expect, test } from "bun:test"
import { pageReadsOf, readFactsOf } from "./page-reads.ts"

const FILE = "app/pages/posts/[id].tsx"
const HEAD =
  'import { param, read, searchParam } from "@hamur/adapter-react";\nimport { getPost, listPosts } from "#server";\n'
const of = (source: string, file = FILE) => pageReadsOf(file, source, file)
const reads = (entries: string, head = HEAD) => of(`${head}export const reads = { ${entries} };`)
const input = (text: string) => reads(`post: read(getPost, ${text})`)!.post!.input
const DOCS = /; see https:\/\/server\.hamur\.dev\/errors\/HAMUR_E\d{4}$/
const message = (run: () => unknown): string => {
  try {
    run()
  } catch (error) {
    return (error as Error).message.replace(DOCS, "")
  }
  throw new Error("nothing was thrown")
}

describe("what the build reads", () => {
  test("each read with its function, input, sources, lazy and line", () => {
    const found = of(`${HEAD}
export const reads = {
  post: read(getPost, { id: param("id") }),
  // a comment with post: in it
  "all-posts": read(listPosts, { filter: { tag: searchParam("tag"), ids: [param("id"), 1] } }, { lazy: true }),
} satisfies Reads

export default function Post() {
  return <p>{"reads"}</p>
}
`)
    expect(found).toEqual({
      post: {
        fn: "getPost",
        from: { specifier: "#server", imported: "getPost" },
        input: { id: { "~p": "id" } },
        params: ["id"],
        search: false,
        at: `${FILE}:5`,
      },
      "all-posts": {
        fn: "listPosts",
        from: { specifier: "#server", imported: "listPosts" },
        input: { filter: { tag: { "~s": "tag" }, ids: [{ "~p": "id" }, 1] } },
        lazy: true,
        params: ["id"],
        search: true,
        at: `${FILE}:7`,
      },
    })
  })

  test("every literal an input may hold", () => {
    expect(
      input(
        '{ a: "x", b: \'say "hi"\', c: -1.5, d: true, e: false, f: null, g: [1, ["y"]], "h-i": {}, j: undefined, 2: "n" }',
      ),
    ).toEqual({ a: "x", b: 'say "hi"', c: -1.5, d: true, e: false, f: null, g: [1, ["y"]], "h-i": {}, 2: "n" })
    expect(input('"plain"')).toBe("plain")
    expect(input('param<number>("id")')).toEqual({ "~p": "id" })
    expect(input('{ slug: param("...slug?") }')).toEqual({ slug: { "~p": "...slug?" } })
  })

  test("a string that holds a newline, a quote, a backslash or an escape", () => {
    expect(input('{ q: "a\\nb" }')).toEqual({ q: "a\nb" })
    expect(input('{ q: "a\\n`\\\\ \\${x}" }')).toEqual({ q: "a\n`\\ ${x}" })
    expect(input('{ q: "\\u00e9\\t\\x41" }')).toEqual({ q: "é\tA" })
  })

  test("an input that is the literal undefined is none, and options may follow it", () => {
    expect(reads("post: read(getPost, undefined, { lazy: true })")!.post).toMatchObject({ lazy: true, params: [] })
    expect(reads("post: read(getPost, undefined, { lazy: true })")!.post).not.toHaveProperty("input")
    expect(reads("post: read(getPost)")!.post).not.toHaveProperty("input")
    expect(reads("post: read(getPost, { id: 1 }, { lazy: false })")!.post).not.toHaveProperty("lazy")
  })

  test("the value of an enum member the file declares", () => {
    const found = of(`${HEAD}enum Kind { A = 3 }\nexport const reads = { post: read(getPost, { kind: Kind.A }) };`)
    expect(found!.post!.input).toEqual({ kind: 3 })
  })

  test("a function of the file, a default import and renamed imports", () => {
    const found = of(`
      import { read as load, param as p } from "hamur/app";
      import { getPost as post } from "#server/blog";
      import stock from "~/lib/stock";
      const own = async () => 1;
      export const reads = { a: load(post, p("id")), b: load(stock), c: load(own) };`)!
    expect(found.a).toMatchObject({
      fn: "post",
      from: { specifier: "#server/blog", imported: "getPost" },
      input: { "~p": "id" },
    })
    expect(found.b).toMatchObject({ fn: "stock", from: { specifier: "~/lib/stock", imported: "default" } })
    expect(found.c).not.toHaveProperty("from")
  })

  test("every form a function of the file is declared in", () => {
    for (const own of [
      "function own() {}",
      "export async function* own() {}",
      "class own {}",
      "const first = [1, 2], own = () => 1;",
      "let { a: own, b } = tools;",
      "const [, own] = tools;",
    ]) {
      const found = of(`${HEAD}${own}\nexport const reads = { post: read(own) };`)!
      expect(found.post!.fn).toBe("own")
      expect(found.post).not.toHaveProperty("from")
    }
  })

  test("an import with a comment in its braces, a name outside ASCII, and one beside a default or a namespace", () => {
    const from = (head: string, fn: string) =>
      of(`import { read } from "hamur/app";\n${head}\nexport const reads = { post: read(${fn}) };`)!.post!.from
    expect(
      from('import {\n  // the "list"\n  listPosts, /* one } */ getPost as post,\n} from "#server";', "post"),
    ).toEqual({
      specifier: "#server",
      imported: "getPost",
    })
    expect(from('import { getÖffnung as größe } from "#server";', "größe")).toEqual({
      specifier: "#server",
      imported: "getÖffnung",
    })
    expect(from('import stock, { getPost, type Post } from "#server";', "getPost")).toEqual({
      specifier: "#server",
      imported: "getPost",
    })
    expect(from('import stock, * as rest from "#server";', "stock")).toEqual({
      specifier: "#server",
      imported: "default",
    })
  })

  test("nothing for a file without the export, whatever else is called reads", () => {
    expect(of(`${HEAD}const reads = { post: 1 };\nexport default () => reads;`)).toBeUndefined()
    expect(of("export type reads = string;\nexport default () => 1;")).toBeUndefined()
    expect(of("export default () => 1;")).toBeUndefined()
    expect(of("export const reads = {};")).toEqual({})
  })
})

describe("page formats", () => {
  const literal = `export const reads = { post: read(getPost, { id: param("id") }) }`
  const script = 'import { param, read } from "hamur/app"\nimport { getPost } from "#server"\n'
  const read = (file: string, source: string) => of(source, file)?.post

  test.each(["ts", "tsx", "mts", "js", "jsx", "mjs"])("a .%s file", (extension) => {
    const file = `app/pages/a.${extension}`
    expect(read(file, `${script}${literal}`)).toMatchObject({ fn: "getPost", params: ["id"], at: `${file}:3` })
  })

  test("a .vue file, its export and its imports in two blocks", () => {
    const source = `<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
${literal}
</script>
<script setup lang="ts">
import { getPost } from "#server"
</script>
<template><p>export const reads = 1</p></template>
`
    expect(read("app/pages/a.vue", source)).toMatchObject({
      from: { specifier: "#server", imported: "getPost" },
      at: "app/pages/a.vue:3",
    })
  })

  test("a .vue file with JSX in a script of lang tsx", () => {
    const source = `<script lang="tsx">\n${script}${literal}\nexport default () => <p>post</p>\n</script>`
    expect(read("app/pages/a.vue", source)).toMatchObject({ fn: "getPost", at: "app/pages/a.vue:4" })
  })

  test("a .svelte file", () => {
    const source = `<script module lang="ts">\n${script}${literal}\n</script>\n<p>post</p>`
    expect(read("app/pages/a.svelte", source)).toMatchObject({ fn: "getPost", at: "app/pages/a.svelte:4" })
  })

  test("a Markdown page has none, and an .mdx file that exports reads fails", () => {
    expect(of(`# Guide\n\n${literal}\n`, "app/pages/guide.md")).toBeUndefined()
    expect(of("# Guide\n\nIt reads well.\n", "app/pages/guide.mdx")).toBeUndefined()
    expect(message(() => of(`${script}\n${literal}\n\n# Guide\n`, "app/pages/guide.mdx"))).toBe(
      "HAMUR_E1498 app/pages/guide.mdx:4: the build cannot read reads: a Markdown page has none; call useAsyncData in a component the page shows",
    )
  })

  test("an .mdx file that may export reads fails: with a blank line in the object, and with a re-export", () => {
    const failed = (source: string) => message(() => of(source, "app/pages/guide.mdx"))
    const text =
      "the build cannot read reads: a Markdown page has none; call useAsyncData in a component the page shows"
    expect(failed("---\ntitle: A\n---\n\nexport const reads = {\n\n  post: 1,\n}\n")).toBe(
      `HAMUR_E1498 app/pages/guide.mdx:5: ${text}`,
    )
    expect(failed('# A\n\nexport { reads } from "./shared"\n')).toBe(`HAMUR_E1498 app/pages/guide.mdx:3: ${text}`)
    expect(failed('# A\n\nexport * from "./shared"\n')).toBe(
      'HAMUR_E1498 app/pages/guide.mdx:3: the build cannot read reads: the file re-exports from "./shared"; name what the page exports: a Markdown page has no reads',
    )
    expect(of('# A\n\n```ts\nexport * from "./shared"\n```\n', "app/pages/guide.mdx")).toBeUndefined()
    expect(of('export * as chart from "./chart"\n\n# A\n', "app/pages/guide.mdx")).toBeUndefined()
  })
})

describe("what the build refuses", () => {
  const NOT_LITERAL =
    'the build cannot read reads: it is not a literal object; write: export const reads = { post: read(getPost, { id: param("id") }) }'

  test.each([
    ["a call", "export const reads = defineReads({});"],
    ["a let", "export let reads = {};"],
    ["a list of exports", "const reads = {};\nexport { reads };"],
    ["a spread", "export const reads = { ...shared };"],
    ["a computed key", 'export const reads = { ["post"]: read(getPost) };'],
    ["a method", "export const reads = { post() {} };"],
    ["an expression around it", "export const reads = {}[KEY];"],
  ])("%s", (_, statement) => {
    expect(message(() => of(`${HEAD}${statement}`)).replace(/:\d:/, ":<line>:")).toBe(
      `HAMUR_E1498 ${FILE}:<line>: ${NOT_LITERAL}`,
    )
  })

  const refused = (entries: string, head?: string) =>
    message(() => reads(entries, head)).replace(
      /^HAMUR_E1498 app\/pages\/posts\/\[id\]\.tsx:\d+: the build cannot read reads: /,
      "",
    )

  test("an entry that is no read()", () => {
    expect(refused("post: getPost")).toBe("reads.post is getPost; write read(getPost)")
    expect(refused("getPost")).toBe("reads.getPost is getPost; write read(getPost)")
    expect(refused("post: getPost({ id: 1 })")).toBe("reads.post is getPost({ id: 1 }); write read(getPost)")
    expect(refused("post: 1")).toBe("reads.post is 1; write read(getPost)")
  })

  test("a read of another module", () => {
    expect(refused("post: read(getPost)", 'import { read } from "./read"\nimport { getPost } from "#server"\n')).toBe(
      'reads.post calls a read that is not Hamur\'s; write: import { read } from "hamur/app"',
    )
  })

  test("a function written in place", () => {
    const text =
      "reads.post reads a function written in place; give it a name and write read(loadPost, …), or make it a handler in server/"
    expect(refused("post: read(() => 1)")).toBe(text)
    expect(refused("post: read(async ({ id }) => id, { id: 1 })")).toBe(text)
    expect(refused("post: read(function () {})")).toBe(text)
  })

  test("a member of a namespace, and the namespace", () => {
    const head = 'import { read } from "hamur/app"\nimport * as api from "#server"\n'
    expect(refused("post: read(api.getPost)", head)).toBe(
      'reads.post calls api.getPost; import it by name: import { getPost } from "#server"',
    )
    expect(refused("post: read(api)", head)).toBe(
      'reads.post calls api; import it by name: import { getPost } from "#server"',
    )
  })

  test("a function the file neither imports nor declares", () => {
    const text = (name: string) =>
      `reads.post reads ${name}, which the file neither imports nor declares; import it by name: import { ${name} } from "#server"`
    expect(refused("post: read(loadPost)")).toBe(text("loadPost"))
    expect(
      refused("post: read(getPost)", 'import { read } from "hamur/app";\nimport type { getPost } from "#server";\n'),
    ).toBe(text("getPost"))
    expect(refused("post: read(own)", `${HEAD}const make = () => { const own = 1; return own };\n`)).toBe(text("own"))
  })

  test("another expression in place of the function", () => {
    expect(refused("post: read(pick(1))")).toBe(
      "reads.post reads pick(1); write read(getPost), with the name of a function",
    )
  })

  test("an option lazy that is no literal", () => {
    const text = "the option lazy of reads.post is not a literal; write true or false"
    expect(refused("post: read(getPost, {}, { lazy: LAZY })")).toBe(text)
    expect(refused("post: read(getPost, {}, options)")).toBe(text)
    expect(refused("post: read(getPost, {}, { ...options })")).toBe(text)
    expect(refused('post: read(getPost, {}, { lazy: "yes" })')).toBe(text)
  })

  test("a re-export, by name or of everything", () => {
    const text =
      'HAMUR_E1498 app/pages/posts/[id].tsx:2: the build cannot read reads: the file re-exports from "../../shared/Post"; import the component and write reads in this file'
    expect(message(() => of('\nexport { default, reads } from "../../shared/Post";'))).toBe(text)
    expect(message(() => of('\nexport { data as reads } from "../../shared/Post";'))).toBe(text)
    expect(message(() => of('\nexport * from "../../shared/Post";'))).toBe(text)
    expect(of('export { default } from "../../shared/Post";\nexport type * from "./types";')).toBeUndefined()
  })

  test("an input value that is no literal, with the path to it", () => {
    const text = (entry: string) =>
      message(() => reads(`posts: read(listPosts, ${entry})`)).replace("HAMUR_E1499 app/pages/posts/[id].tsx:3: ", "")
    const rest =
      '; the build reads literals, param("…") and searchParam("…"). Write the value here, or set it in listPosts'
    expect(text("{ size: SIZE }")).toBe(`the input of reads.posts holds SIZE at "size"${rest}`)
    expect(text("{ size }")).toBe(`the input of reads.posts holds size at "size"${rest}`)
    expect(text("INPUT")).toBe(`the input of reads.posts holds INPUT${rest}`)
    expect(text("{ filter: { ids: [1, next()] } }")).toBe(
      `the input of reads.posts holds next() at "filter.ids.1"${rest}`,
    )
    expect(text("{ ...base }")).toBe(`the input of reads.posts holds ...base${rest}`)
    expect(text("{ id: param(name) }")).toBe(`the input of reads.posts holds param(name) at "id"${rest}`)
    expect(text("{ ids: [undefined] }")).toBe(`the input of reads.posts holds undefined at "ids.0"${rest}`)
    expect(text('{ "~p": "id" }')).toContain('holds "~p": "id"')
    expect(text("{ q: `a ${b}` }")).toContain('at "q"')
  })
})

describe("what a read waits for", () => {
  const facts = (source: string, file = FILE) => readFactsOf(file, source, file)

  test("a search schema, meta.params, meta.validate and meta.middleware", () => {
    expect(facts("export const search = schema;\nexport default 1;")).toEqual({ waits: ["search"], meta: {} })
    expect(facts("export const meta = { middleware: [auth], params: { id: num } };")).toEqual({
      waits: ["params", "middleware"],
      middleware: true,
      meta: {},
    })
    expect(facts("export const meta = { validate: (route) => route.params.id !== '0' };").waits).toEqual(["validate"])
    expect(facts("export const meta = { title: 'A' };")).toEqual({ waits: [], meta: {} })
  })

  test("a meta the build cannot read counts as each", () => {
    const unknown = {
      waits: ["params", "validate", "middleware"],
      middleware: true,
      meta: { layout: null, staleTime: null, gcTime: null },
    }
    expect(facts("export const meta = definePageMeta({});")).toEqual(unknown as never)
    expect(facts("export const meta = { ...shared };")).toEqual(unknown as never)
    expect(facts('export * from "./shared";')).toEqual({
      ...unknown,
      waits: ["search", "params", "validate", "middleware"],
    } as never)
  })

  test.each([
    ["a computed string key", '["middleware"]: [auth]'],
    ["a computed name", "[KEY]: [auth]"],
    ["a getter", "get middleware() { return [auth] }"],
    ["a getter with a computed key", '"title": "A", get ["params"]() { return {} }'],
    ["an async method", "async middleware() {}"],
    ["a prototype", "__proto__: { middleware: auth }"],
  ])("a meta with %s counts as each, and has no known layout", (_, member) => {
    expect(facts(`export const meta = { layout: "team", ${member} };`)).toEqual({
      waits: ["params", "validate", "middleware"],
      middleware: true,
      meta: { layout: null, staleTime: null, gcTime: null },
    })
  })

  test("a meta that is written to after its literal, or goes on after it, counts as each", () => {
    for (const source of [
      "export const meta = { title: 'A' };\nmeta.middleware = [auth];",
      'export const meta = { title: "A" };\nmeta["middleware"] ??= [auth];',
      "export const meta = { title: 'A' };\nObject.assign(meta, shared);",
      "export const meta = { a: { title: 'A' } }.a;",
    ])
      expect(facts(source).waits).toEqual(["params", "validate", "middleware"])
    expect(facts("export const meta = { title: 'A' };\nexport default () => meta.title === 'A';").waits).toEqual([])
  })

  test("a method and a shorthand are plain keys", () => {
    expect(facts("export const meta = { middleware() {} };")).toEqual({
      waits: ["middleware"],
      middleware: true,
      meta: {},
    })
    expect(facts("export const meta = { params, layout };")).toEqual({ waits: ["params"], meta: { layout: null } })
  })

  test("a file the build cannot read counts as all of them", () => {
    const all = ["search", "params", "validate", "middleware"] as never
    expect(facts("export const meta = {").waits).toEqual(all)
    expect(facts('<script src="./page.ts"></script>\n<template><p>a</p></template>', "app/pages/a.vue").waits).toEqual(
      all,
    )
    expect(facts("anything", "app/pages/a.page").waits).toEqual(all)
    expect(facts("<template><p>a</p></template>", "app/pages/a.vue").waits).toEqual([])
  })

  test("a search schema in an .mdx file, also one with a blank line in it", () => {
    expect(facts("export const search = schema\n\n# A\n", "app/pages/a.mdx").waits).toEqual(["search"])
    expect(facts("export const search = object({\n\n  page: number(),\n})\n", "app/pages/a.mdx").waits).toEqual([
      "search",
    ])
    expect(facts("# A\n\nHow search works.\n", "app/pages/a.mdx").waits).toEqual([])
  })

  test("the literal layout and cache times, null for one that is not a literal", () => {
    expect(facts('export const meta = { layout: "team", staleTime: 1000, gcTime: DAY };').meta).toEqual({
      layout: "team",
      staleTime: 1000,
      gcTime: null,
    })
    expect(facts('export const meta = { ...shared, layout: { name: "team" } };').meta.layout).toBe("team")
    expect(facts("export const meta = { layout: false };").meta).toEqual({ layout: false })
    expect(facts("---\nlayout: docs\n---\n# A\n", "app/pages/a.md").meta).toEqual({ layout: "docs" })
  })
})
