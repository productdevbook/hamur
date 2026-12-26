import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { checkFormTools } from "./form-tools.ts"
import type { RouteRecord } from "./types.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function app(sources: Record<string, string>) {
  const dir = await mkdtemp(join(tmpdir(), "hamur-form-tools-"))
  dirs.push(dir)
  for (const [file, source] of Object.entries(sources)) {
    await mkdir(join(dir, file, ".."), { recursive: true })
    await writeFile(join(dir, file), source)
  }
  const route = (name: string, path: string): RouteRecord => ({
    name,
    path,
    file: join(dir, `app/pages/${name}.tsx`),
    children: [],
  })
  return { dir, route }
}

const form = (name: string) =>
  `export const F = () => <form toolname="${name}"><input name="q" toolparamdescription="query" /></form>;\n`

test("two forms with one toolname in one page's graph fail with both locations", async () => {
  const { dir, route } = await app({
    "app/pages/index.tsx": `import { Search } from "../components/Search";\nexport default () => (\n  <>\n    <form toolname="search" />\n    <Search />\n  </>\n);\n`,
    "app/components/Search.tsx": `import "react";\n${form("search")}export const Search = F;\n`,
  })
  expect(() => checkFormTools({ rootDir: dir, routes: [route("index", "/")], layouts: [], tools: [] })).toThrow(
    'Two forms with toolname "search" on /: app/pages/index.tsx:4 and app/components/Search.tsx:2',
  )
})

test("the same toolname on two pages that share no file is fine, and a layout is part of its pages' graphs", async () => {
  const { dir, route } = await app({
    "app/pages/a.tsx": form("search"),
    "app/pages/b.tsx": form("search"),
    "app/pages/c.tsx": `export const meta = { layout: "shell" };\n${form("search")}`,
    "app/layouts/shell.tsx": form("search"),
  })
  const routes = [route("a", "/a"), route("b", "/b")]
  expect(checkFormTools({ rootDir: dir, routes, layouts: [], tools: [] })).toEqual([])
  expect(() =>
    checkFormTools({
      rootDir: dir,
      routes: [route("c", "/c")],
      layouts: [{ name: "shell", file: join(dir, "app/layouts/shell.tsx") }],
      tools: [],
    }),
  ).toThrow('Two forms with toolname "search" on /c')
})

test("the layout of a page is read from its meta, in the object form too, and from no other key", async () => {
  const { dir, route } = await app({
    "app/pages/c.tsx": `const view = { layout: "plain" };\nexport const meta = { layout: { props: {}, name: "shell" } };\n${form("search")}`,
    "app/layouts/shell.tsx": form("search"),
  })
  const layouts = [{ name: "shell", file: join(dir, "app/layouts/shell.tsx") }]
  expect(() => checkFormTools({ rootDir: dir, routes: [route("c", "/c")], layouts, tools: [] })).toThrow(
    'Two forms with toolname "search" on /c',
  )
})

test("a toolname that is not a literal is not read, and braces around a literal are", async () => {
  const { dir, route } = await app({
    "app/pages/a.tsx": `const n = "x";\nexport default () => (<><form toolname={n} /><form toolname={n} /><form toolname={"y"} /></>);\n`,
  })
  expect(checkFormTools({ rootDir: dir, routes: [route("a", "/a")], layouts: [], tools: [] })).toEqual([])
})

test("a toolname equal to an app/tools tool name is a warning", async () => {
  const { dir, route } = await app({
    "app/pages/a.tsx": `import "../components/Search";\nexport default () => null;\n`,
    "app/components/Search.tsx": `\n\n\n<form toolname="search" />;\n`,
  })
  expect(
    checkFormTools({
      rootDir: dir,
      routes: [route("a", "/a")],
      layouts: [],
      tools: [{ name: "search", path: join(dir, "app/tools/search.ts") }],
    }),
  ).toEqual([
    'Form toolname "search" (app/components/Search.tsx:4) has the name of the WebMCP tool app/tools/search.ts; the browser keeps whichever registers first',
  ])
})

test("a toolname in a comment or as data-toolname is no form, and two forms on one line are two", async () => {
  const { dir, route } = await app({
    "app/pages/a.tsx": `// <form toolname="search" />\nexport default () => (<>{/* <form toolname="search" /> */}<div data-toolname="search" /></>);\nexport const old = '<!-- <form toolname="search"> -->';\n`,
    "app/pages/b.tsx": `export default () => (<><form toolname="search" /><form toolname="search" /></>);\n`,
  })
  const tools = [{ name: "search", path: join(dir, "app/tools/search.ts") }]
  expect(checkFormTools({ rootDir: dir, routes: [route("a", "/a")], layouts: [], tools })).toEqual([])
  expect(() => checkFormTools({ rootDir: dir, routes: [route("b", "/b")], layouts: [], tools: [] })).toThrow(
    'Two forms with toolname "search" on /b: app/pages/b.tsx:1 and app/pages/b.tsx:1',
  )
})
