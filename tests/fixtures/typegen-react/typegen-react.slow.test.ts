import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../utils/app.ts"
import { restoreFixtureAfterEach } from "../../utils/restore.ts"
import { addLoadFile, INCREMENTAL, typedPathsTest, useFetchInputTest } from "../../utils/typegen.ts"
import { metaNamesTest } from "../../utils/typegen-meta.ts"
import { routeErrorTest, routeNameTest } from "../../utils/typegen-route.ts"
import { posix } from "../../utils/paths.ts"

const REPO = join(import.meta.dir, "../../..")
let root: string

async function run(cmd: string[]) {
  const proc = Bun.spawn(cmd, { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout: stdout + stderr, code }
}

const tsc = () =>
  run([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.json", ...INCREMENTAL])

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-typegen-"))
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|generated)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  await Bun.write(
    join(root, "tsconfig.json"),
    JSON.stringify({
      extends: "./generated/tsconfig.json",
      compilerOptions: { typeRoots: [join(REPO, "node_modules/@types")] },
    }),
  )
})

afterAll(() => rm(root, { recursive: true, force: true }))

restoreFixtureAfterEach(
  () => root,
  () => run([process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "typegen", root]),
)

test("hamur typegen writes the tsconfig and the type files as committed", async () => {
  const result = await run([process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "typegen", root])
  expect(result.code).toBe(0)
  expect(result.stdout).toContain(`Wrote ${join(root, "generated/tsconfig.json")}`)
  const files = (await readdir(join(root, "generated/types"))).sort()
  expect(files).toEqual([
    "assets.d.ts",
    "config.d.ts",
    "doors",
    "env.d.ts",
    "errors.d.ts",
    "fetch-routes.d.ts",
    "functions.d.ts",
    "hamur.d.ts",
    "loaders.d.ts",
    "markdown.d.ts",
    "pages",
    "plugins.d.ts",
    "routes.d.ts",
    "search.d.ts",
    "server.d.ts",
    "tasks.d.ts",
  ])
  const pages = (await readdir(join(root, "generated/types/pages"), { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => posix(join(entry.parentPath, entry.name).slice(join(root, "generated").length + 1)))
    .sort()
  expect(pages).toEqual([
    "types/pages/app/pages/+types/index.d.ts",
    "types/pages/app/pages/+types/search.d.ts",
    "types/pages/app/pages/blog/+types/[slug].d.ts",
    "types/pages/app/pages/docs/+types/[...path].d.ts",
    "types/pages/app/pages/posts/+types/[id].d.ts",
  ])
  for (const file of [
    ...files
      .filter((name) => name !== "pages")
      .map((name) => (name === "doors" ? "types/doors/app.d.ts" : `types/${name}`)),
    ...pages,
    "tsconfig.json",
  ]) {
    expect(await Bun.file(join(root, "generated", file)).text()).toBe(
      await Bun.file(join(import.meta.dir, "generated", file)).text(),
    )
  }
}, 120_000)

test("the app typechecks against the generated types", async () => {
  const result = await tsc()
  expect(result.stdout).toBe("")
  expect(result.code).toBe(0)
}, 120_000)

test("a wrong route param, a wrong $fetch result and a wrong field of a read fail tsc", async () => {
  await Bun.write(
    join(root, "app/wrong.ts"),
    [
      `import { $fetch, type DataOf, type RouteLocation } from "hamur/app";`,
      `export const toPost: RouteLocation = { name: "blog-slug", params: { id: "hello" } };`,
      `export const count: number = (await $fetch("/api/posts/1")).title;`,
      `export const slug = (data: DataOf<typeof reads>): number => data.post.slug;`,
      `export const noParams: RouteLocation = { name: "blog-slug" };`,
      `import { resolveRoute } from "hamur/app";`,
      `export const missing = resolveRoute("blog-slug");`,
      `export const wrongParam = resolveRoute("blog-slug", { id: "x" });`,
      `export const unknownName = resolveRoute("nope");`,
      `import type { reads } from "./pages/blog/[slug].tsx";`,
      "",
    ].join("\n"),
  )
  const result = await tsc()
  expect(result.code).not.toBe(0)
  expect(result.stdout).toContain("app/wrong.ts(2,")
  expect(result.stdout).toContain("app/wrong.ts(3,")
  expect(result.stdout).toContain("app/wrong.ts(4,")
  expect(result.stdout).toContain("app/wrong.ts(5,")
  expect(result.stdout).toContain("app/wrong.ts(7,")
  expect(result.stdout).toContain("app/wrong.ts(8,")
  expect(result.stdout).toContain("app/wrong.ts(9,")
  await rm(join(root, "app/wrong.ts"))
}, 120_000)

test("FetchData resolves a URL to its route's type: a static route wins over a dynamic one, a POST route needs its method, no route is unknown", async () => {
  await Bun.write(
    join(root, "app/fetch-data.ts"),
    [
      `import type { FetchData } from "hamur/app";`,
      `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
      `const same = <_T extends true>() => {};`,
      `same<Equal<FetchData<"/api/search">, { query: string; results: string[] }>>();`,
      `same<Equal<FetchData<"/api/posts/1">, { id: string | string[]; title: string }>>();`,
      `same<Equal<FetchData<"/api/posts/new">, { draft: boolean }>>();`,
      `same<Equal<FetchData<"/api/posts", "POST">, { created: boolean }>>();`,
      `same<Equal<FetchData<"/api/posts">, unknown>>();`,
      `same<Equal<FetchData<"/not-a-route">, unknown>>();`,
      "",
    ].join("\n"),
  )
  const result = await tsc()
  expect(result.stdout).toBe("")
  expect(result.code).toBe(0)
  await Bun.write(
    join(root, "app/fetch-data.ts"),
    [
      `import type { FetchData } from "hamur/app";`,
      `export const n: number = ({} as FetchData<"/api/search">).results;`,
      "",
    ].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("app/fetch-data.ts(2,")
  await rm(join(root, "app/fetch-data.ts"))
}, 120_000)

test("$fetch of a handler route is typed from input and output, per method", async () => {
  await Bun.write(
    join(root, "app/handler-routes.ts"),
    [
      `import { $fetch, type FetchData, type NotSerializable } from "hamur/app";`,
      `import { getPost } from "#server";`,
      `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
      `const same = <_T extends true>() => {};`,
      `const post = await $fetch("/v1/posts/12", { query: { include: "author" } });`,
      `same<Equal<typeof post, { id: string; title: string }>>();`,
      `same<Equal<FetchData<"/v1/posts/12">, { id: string; title: string }>>();`,
      `const renamed = await $fetch("/v1/posts/12", { method: "PATCH", body: { title: "new" } });`,
      `same<Equal<typeof renamed, { id: string; title: string; renamed: boolean }>>();`,
      `const bulk = await $fetch("/v1/bulk", { method: "POST", body: [1, 2] });`,
      `same<Equal<typeof bulk, { count: number }>>();`,
      `const hook = await $fetch("/v1/hooks/stripe", { method: "POST", query: { signature: "x" }, body: new Uint8Array(1) });`,
      `same<Equal<typeof hook, NotSerializable<"not serializable: output is an instance of Map, which JSON cannot carry; return plain data on a route">>>();`,
      `same<Equal<Parameters<typeof getPost>[0], { id: string; include?: string }>>();`,
      `export const unchecked = await $fetch("/v1/refused");`,
      `same<Equal<typeof unchecked, unknown>>();`,
      "",
    ].join("\n"),
  )
  const result = await tsc()
  expect(result.stdout).toBe("")
  expect(result.code).toBe(0)
  await Bun.write(
    join(root, "app/handler-routes.ts"),
    [
      `import { $fetch } from "hamur/app";`,
      `import { refused } from "#server";`,
      `export const a: number = (await $fetch("/v1/posts/12")).title;`,
      `(await $fetch("/v1/posts/12", { query: { include: 1 } })).title;`,
      `(await $fetch("/v1/posts/12", { query: { nope: "x" } })).title;`,
      `(await $fetch("/v1/posts/12", { method: "PATCH", body: { title: 1 } })).title;`,
      `(await $fetch("/v1/bulk", { method: "POST", body: ["a"] })).count;`,
      `refused();`,
      "",
    ].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  for (const line of [3, 4, 5, 6, 7, 8]) expect(wrong.stdout).toContain(`app/handler-routes.ts(${line},`)
  expect(wrong.stdout).toContain("returned an instance of Map, which JSON cannot carry; return plain data on a route")
  await rm(join(root, "app/handler-routes.ts"))
}, 120_000)

test("$fetch checks body and query of a literal call against the route's input as sent; every other call stays loose", async () => {
  const header = [
    `import { $fetch, type FetchData, type FetchOptions, type RouteInput } from "hamur/app";`,
    `import type { RouteInput as ServerRouteInput } from "hamur/server";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
  ]
  await Bun.write(
    join(root, "app/route-input.ts"),
    [
      ...header,
      `same<Equal<RouteInput<"/api/posts", "POST">, { title: string }>>();`,
      `same<Equal<ServerRouteInput<"/api/posts", "POST">, { title: string }>>();`,
      `same<Equal<RouteInput<"/v1/drafts", "POST">, { title: string; draft?: boolean }>>();`,
      `same<Equal<RouteInput<"/v1/posts/12">, { include?: string }>>();`,
      `same<Equal<RouteInput<"/v1/posts/12", "PATCH">, { title: string }>>();`,
      `same<Equal<RouteInput<"/api/upload", "POST">, { name: string }>>();`,
      `same<Equal<RouteInput<"/v1/untyped", "POST">, unknown>>();`,
      `same<Equal<RouteInput<"/not-a-route">, unknown>>();`,
      `const created = await $fetch("/api/posts", { method: "POST", body: { title: "x" } });`,
      `same<Equal<typeof created, { created: boolean }>>();`,
      `const lower = await $fetch("/api/posts", { method: "post", body: { title: "x" } });`,
      `same<Equal<typeof lower, { created: boolean }>>();`,
      `await $fetch("/v1/drafts", { method: "POST", body: { title: "x" } });`,
      `await $fetch("/v1/untyped", { method: "POST", body: 1 });`,
      `const post = await $fetch("/v1/posts/12", { query: { include: "author" } });`,
      `same<Equal<typeof post, { id: string; title: string }>>();`,
      `await $fetch("/v1/posts/12");`,
      `await $fetch("/v1/posts/12", { method: "PATCH", body: { title: "new" } });`,
      `await $fetch("/api/upload", { method: "POST", query: { name: "a.txt" }, body: new Uint8Array(1) });`,
      `const options: FetchOptions = { method: "POST", body: { title: 1 } };`,
      `await $fetch("/api/posts", options);`,
      `const method = "POST" as string;`,
      `await $fetch("/api/posts", { method, body: 1 });`,
      `await $fetch("/api/search", { method: "HEAD" });`,
      `await $fetch("/v1/posts/12", { method: "head", query: { include: "x" } });`,
      `await $fetch("/api/search", { method: "OPTIONS" });`,
      `await $fetch(Math.random() ? "/api/posts" : "/elsewhere", { method: "POST", body: 1 });`,
      `await $fetch("/api/posts", { method: "POST", baseURL: "https://external.example", body: { other: 1 } });`,
      `await $fetch.create({ baseURL: "https://external.example" })("/api/posts", { method: "POST", body: { other: 1 } });`,
      `await $fetch("/proxy/a/b", { query: { any: 1 } });`,
      `await $fetch("/v1/posts/12/comments", { query: { include: 1 } });`,
      `const url: string = "/api/posts";`,
      `await $fetch(url, { method: "POST", body: 1 });`,
      `const id: string = "12";`,
      `await $fetch(\`/v1/posts/\${id}\`, { query: { include: "author" } });`,
      `const typed = await $fetch<{ id: string }>("/api/posts", { method: "POST", body: 1 });`,
      `same<Equal<typeof typed, { id: string }>>();`,
      `export const wrap = <U extends string>(url: U) => $fetch(url);`,
      `export const wrapWith = <U extends string>(url: U, init?: FetchOptions) => $fetch(url, init);`,
      `export const wrapTyped = <T, U extends string>(url: U) => $fetch<T>(url, { headers: {} });`,
      `await $fetch("/v1/paged", { query: { page: 1 } });`,
      `const found = await $fetch("/v1/items/1?q=x");`,
      `same<Equal<typeof found, { id: string; q: string }>>();`,
      `await $fetch("/v1/items/1?other=1", { query: { more: 1 } });`,
      `same<Equal<RouteInput<"/v1/items/1?q=x">, { q: string }>>();`,
      `same<Equal<RouteInput<"/v1/u/x/y">, { other?: string }>>();`,
      `same<Equal<RouteInput<"/v1/u/x/y/z">, { need: string }>>();`,
      `const pairData = await $fetch("/v1/u/x/y");`,
      `same<Equal<typeof pairData, { pair: string }>>();`,
      `same<Equal<FetchData<"/v1/posts/latest", "PATCH">, unknown>>();`,
      `const withQuery = $fetch.create({ query: { q: "x" } });`,
      `await withQuery("/v1/items/1");`,
      `await $fetch.create({ method: "POST" })("/api/posts", { body: { title: "x" } });`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  const wrong: [string, string][] = [
    [
      `$fetch("/api/posts", { method: "POST", body: { title: 1 } });`,
      "Type 'number' is not assignable to type 'string'",
    ],
    [
      `$fetch("/api/posts", { method: "post", body: { title: 1 } });`,
      "Type 'number' is not assignable to type 'string'",
    ],
    [`$fetch("/api/posts", { method: "POST" });`, "Property 'body' is missing"],
    [`$fetch("/api/posts", { method: "POST", body: { title: "x", nope: 1 } });`, "'nope' does not exist"],
    [`$fetch("/v1/posts/12", { query: { include: 1 } });`, "Type 'number' is not assignable to type 'string'"],
    [`$fetch("/v1/posts/12", { method: "PATCH", body: {} });`, "Property 'title' is missing"],
    [
      `$fetch("/v1/posts/12", { method: "patch", body: { title: 1 } });`,
      "Type 'number' is not assignable to type 'string'",
    ],
    [`$fetch("/v1/drafts", { method: "POST", body: { draft: true } });`, "Property 'title' is missing"],
    [`$fetch("/v1/bulk", { method: "POST" });`, "Property 'body' is missing"],
    [`$fetch("/api/upload", { method: "POST", body: { name: "a" } });`, "Property 'query' is missing"],
    [
      `$fetch.create({ headers: {} })("/api/posts", { method: "POST", body: { title: 1 } });`,
      "Type 'number' is not assignable to type 'string'",
    ],
    [
      `export const annotated: { created: boolean } = await $fetch("/api/posts", { method: "POST", body: { title: 1 } });`,
      "Type 'number' is not assignable to type 'string'",
    ],
    [`$fetch("/v1/paged", { query: { page: "1" } });`, "Type 'string' is not assignable to type 'number'"],
    [`$fetch("/v1/items/1", {});`, "Property 'query' is missing"],
    [`$fetch("/v1/u/x/y", { query: { need: "x" } });`, "'need' does not exist"],
    [`$fetch("/v1/u/x/y/z", { query: {} });`, "Property 'need' is missing"],
    [
      `$fetch("/v1/posts/latest", { method: "PATCH", body: { title: "x" } });`,
      "not assignable to parameter of type 'undefined'",
    ],
    [`$fetch("/proxy/a/b", { method: "POST", body: { any: 1 } });`, "not assignable to parameter of type 'undefined'"],
  ]
  await Bun.write(join(root, "app/route-input.ts"), [...header, ...wrong.map(([line]) => line), ""].join("\n"))
  const result = await tsc()
  expect(result.code).not.toBe(0)
  const errors = new Map<number, string>()
  let current = 0
  for (const line of result.stdout.split("\n")) {
    const at = /^app\/route-input\.ts\((\d+),\d+\): error/.exec(line)
    if (at) current = Number(at[1])
    else if (!line.startsWith(" ")) current = 0
    if (current) errors.set(current, `${errors.get(current) ?? ""}${line}\n`)
  }
  expect([...errors.keys()].sort((a, b) => a - b)).toEqual(wrong.map((_, index) => header.length + index + 1))
  for (const [index, [, reason]] of wrong.entries()) expect(errors.get(header.length + index + 1)).toContain(reason)
  await rm(join(root, "app/route-input.ts"))
}, 120_000)

test("useFetch is typed from the server route: the route's data, a type argument still wins, no route is unknown, a wrong field fails tsc", async () => {
  const header = [
    `import { useFetch } from "@hamur/adapter-react";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
  ]
  await Bun.write(
    join(root, "app/use-fetch.ts"),
    [
      ...header,
      `interface Foo { foo: number }`,
      `export function check() {`,
      `  const results: string[] | undefined = useFetch("/api/search").data?.results;`,
      `  const getter: string[] | undefined = useFetch(() => "/api/search").data?.results;`,
      `  const post: string | undefined = useFetch("/api/posts/1").data?.title;`,
      `  const created: boolean | undefined = useFetch("/api/posts", { method: "POST", body: { title: "x" } }).data?.created;`,
      `  const foo = useFetch<Foo>("/api/x").data;`,
      `  same<Equal<typeof foo, Foo | undefined>>();`,
      `  const none = useFetch("/not-a-route").data;`,
      `  same<Equal<typeof none, unknown>>();`,
      `  return [results, getter, post, created, foo];`,
      `}`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(
    join(root, "app/use-fetch.ts"),
    [
      ...header,
      `export const wrong = useFetch("/api/search").data?.nope;`,
      `export const mismatch: number | undefined = useFetch("/api/search").data?.results;`,
      "",
    ].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("app/use-fetch.ts(4,")
  expect(wrong.stdout).toContain("app/use-fetch.ts(5,")
  await rm(join(root, "app/use-fetch.ts"))
}, 120_000)

test("the config shapes, a cached route and an unknown $fetch URL are typed; a misspelt key, a wrong annotation and an unknown result fail tsc", async () => {
  const lines = [
    `import { type ReadContext, $fetch } from "hamur/app";`,
    `import { useFetch, useRuntimeConfig } from "@hamur/adapter-react";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
    `export function check() {`,
    `  same<Equal<ReturnType<typeof useRuntimeConfig>["public"]["theme"]["color"], string>>();`,
    `  const color: string = useRuntimeConfig().public.theme.color;`,
    `  const base: string = useRuntimeConfig().public.apiBase;`,
    `  const data = useFetch("/api/cached").data;`,
    `  same<Equal<typeof data, { id: string } | undefined>>();`,
    `  // @ts-expect-error`,
    `  useRuntimeConfig().public.colour;`,
    `  // @ts-expect-error`,
    `  useRuntimeConfig().public.apiBsae;`,
    `  return [color, base];`,
    `}`,
    `export const loadColor = (_input: void, { runtimeConfig }: ReadContext): string => {`,
    `  // @ts-expect-error`,
    `  runtimeConfig.nope;`,
    `  return runtimeConfig.public.theme.color;`,
    `};`,
    `export async function fetches() {`,
    `  const a: { id: string } = await $fetch("/api/cached");`,
    `  // @ts-expect-error`,
    `  const n: number = await $fetch("/api/cached");`,
    `  // @ts-expect-error`,
    `  (await $fetch("/nope")).whatever;`,
    `  const typed: { id: string } = await $fetch<{ id: string }>("/nope");`,
    `  const route: string[] = (await $fetch("/api/search")).results;`,
    `  return [a, n, typed, route];`,
    `}`,
    "",
  ]
  await Bun.write(join(root, "app/shapes.ts"), lines.join("\n"))
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(join(root, "app/shapes.ts"), lines.filter((line) => !line.includes("@ts-expect-error")).join("\n"))
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  const errors = wrong.stdout.split("\n").filter((line) => line.startsWith("app/shapes.ts("))
  expect(errors.map((line) => line.replace(/^app\/shapes\.ts\((\d+),\d+\): error (TS\d+).*$/, "$1 $2"))).toEqual([
    "11 TS2339",
    "12 TS2551",
    "16 TS2339",
    "21 TS2322",
    "22 TS2571",
  ])
  await rm(join(root, "app/shapes.ts"))
}, 120_000)

test("the runtime config of a load is typed, and a misspelt key fails tsc", async () => {
  const load = [
    `import type { Load } from "hamur/app";`,
    `export const load = ((ctx) => {`,
    `  const secret: string = ctx.runtimeConfig.apiSecret;`,
    `  // @ts-expect-error`,
    `  ctx.runtimeConfig.nope;`,
    `  return { secret };`,
    `}) satisfies Load;`,
    "",
  ]
  await Bun.write(join(root, "app/load-config.ts"), load.join("\n"))
  const result = await tsc()
  expect(result.stdout).toBe("")
  expect(result.code).toBe(0)
  await rm(join(root, "app/load-config.ts"))
}, 120_000)

test("useData takes a route name of a load file, a type of its own or none, and an unknown name fails tsc", async () => {
  await addLoadFile({ root: () => root, run })
  const header = [
    `import { useData } from "@hamur/adapter-react";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
  ]
  await Bun.write(
    join(root, "app/use-data.ts"),
    [
      ...header,
      `export function check() {`,
      `  const slug: string = useData<"blog-slug">().slug;`,
      `  const words: number = useData<"blog-slug">().words;`,
      `  const free = useData<{ a: 1 }>();`,
      `  same<Equal<typeof free, { a: 1 }>>();`,
      `  const unnamed = useData();`,
      `  same<Equal<typeof unnamed, unknown>>();`,
      `  return [slug, words, free];`,
      `}`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(
    join(root, "app/use-data.ts"),
    [
      ...header,
      `export const nope = useData<"nope">();`,
      `export const wrongField: number = useData<"blog-slug">().slug;`,
      "",
    ].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("app/use-data.ts(4,")
  expect(wrong.stdout).toContain("app/use-data.ts(5,")
  await rm(join(root, "app/use-data.ts"))
}, 120_000)

test("useData takes the reads of a page, useRoute().name is the union of route names and params follow a narrowed name, an unknown name fails tsc", async () => {
  const header = [
    `import { useData, useRoute } from "@hamur/adapter-react";`,
    `import { reads } from "./pages/blog/[slug].tsx";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
  ]
  await Bun.write(
    join(root, "app/use-data.ts"),
    [
      ...header,
      `export function check() {`,
      `  const { post } = useData(reads);`,
      `  same<Equal<typeof post, { slug: string; words: number }>>();`,
      `  const route = useRoute();`,
      `  same<Equal<typeof route.name, "blog-slug" | "docs-path" | "index" | "posts-id" | "search">>();`,
      `  if (route.name === "blog-slug") {`,
      `    const param: string = route.params.slug;`,
      `    return [post, param];`,
      `  }`,
      `  if (route.name === "docs-path") {`,
      `    const path: string = route.params.path[0]!;`,
      `    return [path];`,
      `  }`,
      `  return [post];`,
      `}`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(
    join(root, "app/use-data.ts"),
    [
      ...header,
      `export const nope = () => useRoute().name === "nope";`,
      `export const wrongField: number = useData(reads).post.slug;`,
      "",
    ].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("app/use-data.ts(5,")
  expect(wrong.stdout).toContain("app/use-data.ts(6,")
  await rm(join(root, "app/use-data.ts"))
}, 120_000)

test("DataOf gives the value of a page's reads by name, and a wrong field fails tsc", async () => {
  await Bun.write(
    join(root, "app/reads-data.ts"),
    [
      `import type { DataOf } from "hamur/app";`,
      `export const id = (data: DataOf<typeof reads>) => data.post;`,
      `export const wrong = (data: DataOf<typeof reads>): number => data.nope;`,
      `import type { reads } from "./pages/posts/[id].tsx";`,
      "",
    ].join("\n"),
  )
  const result = await tsc()
  expect(result.stdout).not.toContain("app/reads-data.ts(2,")
  expect(result.stdout).toContain("app/reads-data.ts(3,")
  expect(result.stdout).toContain("'nope' does not exist")
  await rm(join(root, "app/reads-data.ts"))
}, 120_000)

test("useMatches gives data and params, and a wrong field of an entry fails tsc", async () => {
  const source = (field: string) =>
    [
      `import { useMatches } from "@hamur/adapter-react";`,
      `export function check() {`,
      `  const posts: unknown[] = useMatches().map((entry) => entry.data?.post);`,
      `  const params: Record<string, string | string[]> = useMatches()[0]!.${field};`,
      `  return [posts, params];`,
      `}`,
      "",
    ].join("\n")
  await Bun.write(join(root, "app/matches.ts"), source("params"))
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(join(root, "app/matches.ts"), source("nope"))
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("app/matches.ts(4,")
  await rm(join(root, "app/matches.ts"))
}, 120_000)

test("useRouteData takes a route name of the loaders and gives its data or undefined, useMatches gives data and params, an unknown name fails tsc", async () => {
  await addLoadFile({ root: () => root, run })
  const header = [
    `import { useMatches, useRouteData } from "@hamur/adapter-react";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
  ]
  await Bun.write(
    join(root, "app/route-data.ts"),
    [
      ...header,
      `export function check() {`,
      `  const post = useRouteData("blog-slug");`,
      `  same<Equal<typeof post, { slug: string; words: number } | undefined>>();`,
      `  const titles: unknown[] = useMatches().map((entry) => entry.data?.slug);`,
      `  const params: Record<string, string | string[]> = useMatches()[0]!.params;`,
      `  return [post, titles, params];`,
      `}`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(
    join(root, "app/route-data.ts"),
    [...header, `export const nope = useRouteData("nope");`, ""].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("app/route-data.ts(4,")
  await rm(join(root, "app/route-data.ts"))
}, 120_000)

test("a plugin's provide is typed on useApp(): its parameters, a typo fails tsc, a plugin providing nothing adds nothing", async () => {
  const header = [
    `import { useApp } from "@hamur/adapter-react";`,
    `import type { HamurAppProvides } from "hamur/app";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
  ]
  await Bun.write(
    join(root, "app/use-app.ts"),
    [
      ...header,
      `export function check() {`,
      `  const app = useApp();`,
      `  const out: string = app.track("x", { a: "b" });`,
      `  same<Equal<keyof HamurAppProvides, "track">>();`,
      `  // @ts-expect-error`,
      `  app.track(1);`,
      `  // @ts-expect-error`,
      `  app.track();`,
      `  return out;`,
      `}`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(join(root, "app/use-app.ts"), [...header, `export const typo = useApp().trak;`, ""].join("\n"))
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("app/use-app.ts(5,")
  expect(wrong.stdout).toMatch(/TS2(339|551)/)
  await rm(join(root, "app/use-app.ts"))
}, 120_000)

test("dependsOn takes the names of the app's plugins: a misspelt one fails tsc", async () => {
  const header = [
    `import { definePlugin } from "hamur/app";`,
    `export const fine = definePlugin({ dependsOn: ["track", "quiet"] });`,
  ]
  await Bun.write(
    join(root, "app/depends.ts"),
    [
      ...header,
      `export const typo = definePlugin({`,
      `  // @ts-expect-error`,
      `  dependsOn: ["trak"],`,
      `});`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(
    join(root, "app/depends.ts"),
    [...header, `export const typo = definePlugin({ dependsOn: ["trak"] });`, ""].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("app/depends.ts(3,")
  await rm(join(root, "app/depends.ts"))
}, 120_000)

test("typegen fails naming the plugin and the key for a plugin that provides hooks", async () => {
  await Bun.write(
    join(root, "app/plugins/bad.ts"),
    `import { definePlugin } from "hamur/app";\nexport default definePlugin(() => ({ provide: { hooks: 1 } }));\n`,
  )
  const result = await run([process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "typegen", root])
  expect(result.code).not.toBe(0)
  expect(result.stdout).toContain(`App plugin "bad" provides "hooks"`)
  await rm(join(root, "app/plugins/bad.ts"))
}, 120_000)

test("useData and LoaderData give the value a load file returns", async () => {
  await addLoadFile({ root: () => root, run })
  const lines = [
    `import { useData } from "@hamur/adapter-react";`,
    `import type { LoaderData } from "hamur/app";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
    `export function check() {`,
    `  const data = useData<"blog-slug">();`,
    `  same<Equal<typeof data, { slug: string; words: number }>>();`,
    `  same<Equal<LoaderData<"blog-slug">, { slug: string; words: number }>>();`,
    `  return data;`,
    `}`,
    "",
  ]
  await Bun.write(join(root, "app/action-data.ts"), lines.join("\n"))
  const result = await tsc()
  expect(result.stdout).toBe("")
  expect(result.code).toBe(0)
  await rm(join(root, "app/action-data.ts"))
}, 120_000)

test("a page's search schema types useRoute().search: the output for a page with one, the string record for a page without", async () => {
  await Bun.write(
    join(root, "app/search-types.ts"),
    [
      `import { useRoute } from "@hamur/adapter-react";`,
      `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
      `const same = <_T extends true>() => {};`,
      `export function check() {`,
      `  const route = useRoute();`,
      `  if (route.name === "search") {`,
      `    same<Equal<typeof route.search, { page: number; tab?: string }>>();`,
      `    const page: number = route.search.page;`,
      `    return page;`,
      `  }`,
      `  if (route.name === "blog-slug") same<Equal<typeof route.search, Record<string, string | string[]>>>();`,
      `  return 0;`,
      `}`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(
    join(root, "app/search-types.ts"),
    [
      `import { useRoute } from "@hamur/adapter-react";`,
      `const route = useRoute();`,
      `export const wrong: string = route.name === "search" ? route.search.page : "";`,
      "",
    ].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("app/search-types.ts(3,")
  await rm(join(root, "app/search-types.ts"))
}, 120_000)

test("a route types file types the page's name, its params, a catch-all and Matches; a wrong param fails tsc", async () => {
  const header = [
    `import type { Route } from "./+types/[slug]";`,
    `import type { Route as Docs } from "../docs/+types/[...path]";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
  ]
  const file = join(root, "app/pages/blog/route-types.ts")
  await Bun.write(
    file,
    [
      ...header,
      `same<Equal<Route.Name, "blog-slug">>();`,
      `same<Equal<Route.Params, { slug: string }>>();`,
      `same<Equal<Docs.Params["path"], string[]>>();`,
      `same<Equal<Route.Matches[0]["params"], { slug: string }>>();`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(
    file,
    [
      ...header,
      `export const slug = ({} as Route.Params).nope;`,
      `export const n: number = ({} as Docs.Params).path;`,
      "",
    ].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  const errors = wrong.stdout.split("\n").filter((line) => line.startsWith("app/pages/blog/route-types.ts("))
  expect(
    errors.map((line) => line.replace(/^app\/pages\/blog\/route-types\.ts\((\d+),\d+\): error (TS\d+).*$/, "$1 $2")),
  ).toEqual(["5 TS2339", "6 TS2322"])
  await rm(file)
}, 120_000)

test("a route types file types the page's load: params, LoadData, a catch-all, Matches; a wrong param fails tsc", async () => {
  await addLoadFile({ root: () => root, run })
  const header = [
    `import type { Route } from "./+types/[slug]";`,
    `import type { Route as Docs } from "../docs/+types/[...path]";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
  ]
  const file = join(root, "app/pages/blog/route-types.ts")
  await Bun.write(
    file,
    [
      ...header,
      `export const load = ((ctx: Route.LoadContext) => ctx.params.slug.toUpperCase()) satisfies Route.Load;`,
      `same<Equal<Route.LoadData, { slug: string; words: number }>>();`,
      `same<Equal<Route.Name, "blog-slug">>();`,
      `same<Equal<Docs.Params["path"], string[]>>();`,
      `same<Equal<Route.Matches[0]["params"], { slug: string }>>();`,
      `same<Equal<Route.ParentData, undefined>>();`,
      `export const search = (ctx: Route.LoadContext): Record<string, string | string[]> => ctx.search;`,
      `export const nope = (ctx: Route.LoadContext) => {`,
      `  // @ts-expect-error`,
      `  return ctx.params.nope;`,
      `};`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(
    file,
    [
      ...header,
      `export const load = ((ctx: Route.LoadContext) => ctx.params.nope) satisfies Route.Load;`,
      `export const n: number = ({} as Docs.Params).path;`,
      "",
    ].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  const errors = wrong.stdout.split("\n").filter((line) => line.startsWith("app/pages/blog/route-types.ts("))
  expect(
    errors.map((line) => line.replace(/^app\/pages\/blog\/route-types\.ts\((\d+),\d+\): error (TS\d+).*$/, "$1 $2")),
  ).toEqual(["5 TS2339", "6 TS2322"])
  await rm(file)
}, 120_000)

test("Route.LoadContext.search is the page's search output", async () => {
  const source = (type: string) =>
    `import type { Route } from "./pages/+types/search";\nexport const page = (ctx: Route.LoadContext): ${type} => ctx.search.page;\n`
  await Bun.write(join(root, "app/load-search.ts"), source("number"))
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(join(root, "app/load-search.ts"), source("string"))
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  expect(wrong.stdout).toContain("app/load-search.ts(2,")
  await rm(join(root, "app/load-search.ts"))
}, 120_000)

test("a page's export type Errors enters HamurErrors, read by useError()", async () => {
  const header = [`import { useError } from "@hamur/adapter-react";`]
  const typegen = () => run([process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "typegen", root])
  const page = join(root, "app/pages/blog/[slug].tsx")
  const original = await Bun.file(page).text()
  const file = join(root, "app/pages/blog/errors.tsx")
  await Bun.write(page, `export type Errors = { 404: { slug: string } };\n${original}`)
  expect((await typegen()).code).toBe(0)
  expect(await Bun.file(join(root, "generated/types/errors.d.ts")).text()).toContain(
    `    "blog-slug": import("../../app/pages/blog/[slug]").Errors;\n`,
  )
  await Bun.write(
    file,
    [
      ...header,
      `export function Check() {`,
      `  const error = useError();`,
      `  return error?.route === "blog-slug" && error.status === 404 ? error.data?.slug : error?.message;`,
      `}`,
      "",
    ].join("\n"),
  )
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(
    file,
    [
      ...header,
      `export function Check() {`,
      `  const error = useError();`,
      `  return error?.route === "blog-slug" && error.status === 404 ? error.data?.nope : error?.message;`,
      `}`,
      "",
    ].join("\n"),
  )
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  const errors = wrong.stdout.split("\n").filter((line) => line.startsWith("app/pages/blog/errors.tsx("))
  expect(
    errors.map((line) => line.replace(/^app\/pages\/blog\/errors\.tsx\((\d+),\d+\): error (TS\d+).*$/, "$1 $2")),
  ).toEqual(["4 TS2339"])
  await Bun.write(page, original)
  await rm(file)
  expect((await typegen()).code).toBe(0)
  expect(await Bun.file(join(root, "generated/types/errors.d.ts")).text()).not.toContain("blog-slug")
}, 120_000)

typedPathsTest({ root: () => root, run, tsc }, "react", "jsx")
routeNameTest({ root: () => root, run, tsc }, "react", "jsx")
routeErrorTest({ root: () => root, run, tsc }, "react")

test("typescript.typedPaths false writes no HamurRoutePaths, and a target no route matches compiles", async () => {
  const config = await Bun.file(join(root, "hamur.config.ts")).text()
  const hamur = join(REPO, "packages/hamur/bin/hamur.ts")
  await Bun.write(
    join(root, "hamur.config.ts"),
    config.replace(`buildDir: "generated",`, `buildDir: "generated",\n  typescript: { typedPaths: false },`),
  )
  expect((await run([process.execPath, hamur, "typegen", root])).code).toBe(0)
  const routes = await Bun.file(join(root, "generated/types/routes.d.ts")).text()
  expect(routes).toContain("interface HamurRoutes {")
  expect(routes).not.toContain("HamurRoutePaths")
  await Bun.write(
    join(root, "app/untyped.tsx"),
    [
      `import { redirect } from "hamur/app";`,
      `import { Link, useRouter } from "@hamur/adapter-react";`,
      `export const link = <Link to="/blgo/a">x</Link>;`,
      `export const go = () => useRouter().navigate("/blgo/a");`,
      `export const away = () => useRouter().navigate("https://x.test");`,
      `export const nope = () => redirect("/nope");`,
      "",
    ].join("\n"),
  )
  const result = await tsc()
  await rm(join(root, "app/untyped.tsx"))
  await Bun.write(join(root, "hamur.config.ts"), config)
  expect((await run([process.execPath, hamur, "typegen", root])).code).toBe(0)
  expect(result.stdout).toBe("")
  expect(result.code).toBe(0)
}, 120_000)
useFetchInputTest({ root: () => root, run, tsc }, "react")

test("$fetch of a route is its JSON answer, the data of a read and a handler call are what the payload carries, a registered transport type is kept", async () => {
  const hamur = join(REPO, "packages/hamur/bin/hamur.ts")
  const index = await Bun.file(join(root, "server/index.ts")).text()
  await Bun.write(
    join(root, "shared/money.ts"),
    [
      `export class Money {`,
      `  constructor(readonly cents: number) {}`,
      `  format(): string { return String(this.cents / 100); }`,
      `  toJSON(): { cents: number } { return { cents: this.cents }; }`,
      `}`,
      `export class Stamp {`,
      `  constructor(readonly at: number) {}`,
      `  toJSON(): number { return this.at; }`,
      `}`,
      "",
    ].join("\n"),
  )
  await Bun.write(
    join(root, "app/transport.ts"),
    [
      `import type { Transport } from "hamur/app";`,
      `import { Money } from "../shared/money.ts";`,
      `export const transport = {`,
      `  Money: { encode: (value) => value instanceof Money && value.cents, decode: (cents: number) => new Money(cents) },`,
      `} satisfies Transport;`,
      "",
    ].join("\n"),
  )
  await Bun.write(
    join(root, "app/pages/now.tsx"),
    [
      `import { read } from "hamur/app";`,
      `import { Money, Stamp } from "../../shared/money.ts";`,
      `const loadNow = () => ({ at: new Date(), price: new Money(100), stamp: new Stamp(1), tags: new Set(["a"]), note: undefined as string | undefined, save() {}, wide: { cents: 1, format: () => "", toJSON: () => ({ cents: 1 }), extra: () => 1 } });`,
      `export const reads = { now: read(loadNow) };`,
      `export default function Now() {`,
      `  return <p>now</p>;`,
      `}`,
      "",
    ].join("\n"),
  )
  await Bun.write(
    join(root, "server/now.ts"),
    [
      `import { defineHandler } from "hamur/server";`,
      `import { Money, Stamp } from "../shared/money.ts";`,
      `export const getApiNow = defineHandler({ method: "GET", route: "/api/now", handler: () => ({ at: new Date(), price: new Money(100), stamp: new Stamp(1), note: undefined as string | undefined, gone: undefined }) });`,
      `export const getApiRawNow = defineHandler({ method: "GET", route: "/api/raw-now", raw: true, handler: () => ({ at: new Date() }) });`,
      `export const getNow = defineHandler({ method: "GET", handler: () => ({ at: new Date(), price: new Money(100), stamp: new Stamp(1), list: [new Date()] }) });`,
      "",
    ].join("\n"),
  )
  await Bun.write(
    join(root, "server/index.ts"),
    `${index}export { getApiNow, getApiRawNow, getNow } from "./now.ts";\n`,
  )
  try {
    expect((await run([process.execPath, hamur, "typegen", root])).code).toBe(0)
    expect(await Bun.file(join(root, "generated/types/config.d.ts")).text()).toContain(
      `  interface HamurTransported extends TransportedOf<typeof import("../../app/transport")["transport"]> {}`,
    )
    const header = [
      `import { $fetch, type DataOf, type NotSerializable } from "hamur/app";`,
      `import { useAsyncData, useData } from "@hamur/adapter-react";`,
      `import { getNow } from "#server";`,
      `import type { Money, Stamp } from "../shared/money.ts";`,
      `import { reads } from "./pages/now.tsx";`,
      `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
      `const same = <_T extends true>() => {};`,
    ]
    await Bun.write(
      join(root, "app/serialized.ts"),
      [
        ...header,
        `const now = await $fetch("/api/now");`,
        `same<Equal<typeof now, { at: string; price: { cents: number }; stamp: number; note?: string }>>();`,
        `const rawNow = await $fetch("/api/raw-now");`,
        `same<Equal<typeof rawNow, { at: string }>>();`,
        `same<Equal<DataOf<typeof reads>["now"]["wide"], NotSerializable<"not serializable: data.wide is an instance of a class with toJSON; register it in app/transport.ts">>>();`,
        `type Data = DataOf<typeof reads>["now"];`,
        `same<Equal<Data["at"], Date>>();`,
        `same<Equal<Data["price"], Money>>();`,
        `same<Equal<Data["stamp"], NotSerializable<"not serializable: data.stamp is an instance of a class with toJSON; register it in app/transport.ts">>>();`,
        `same<Equal<Data["tags"], Set<string>>>();`,
        `same<Equal<Data["note"], string | undefined>>();`,
        `same<Equal<Data["save"], NotSerializable<"not serializable: data.save is a function; the payload cannot carry it">>>();`,
        `const called = await getNow();`,
        `same<Equal<typeof called, { at: Date; price: Money; stamp: NotSerializable<"not serializable: data.stamp is an instance of a class with toJSON; register it in app/transport.ts">; list: Date[] }>>();`,
        `export function Page() {`,
        `  const { now: data } = useData(reads);`,
        `  const { data: fetched } = useAsyncData(getNow);`,
        `  return [data.at.getTime(), data.price.format(), fetched?.at.getTime(), fetched?.price.format()];`,
        `}`,
        "",
      ].join("\n"),
    )
    const ok = await tsc()
    expect(ok.stdout).toBe("")
    expect(ok.code).toBe(0)
    const transport = await Bun.file(join(root, "app/transport.ts")).text()
    await Bun.write(
      join(root, "app/transport.ts"),
      transport
        .replace("import { Money }", "import { Money, Stamp }")
        .replace(
          "} satisfies Transport;",
          "  Stamp: { encode: (value) => value instanceof Stamp && value.at, decode: (at: number) => new Stamp(at) },\n} satisfies Transport;",
        ),
    )
    await Bun.write(
      join(root, "app/added.ts"),
      [
        `import type { DataOf } from "hamur/app";`,
        `import type { Stamp } from "../shared/money.ts";`,
        `import type { reads } from "./pages/now.tsx";`,
        `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
        `const same = <_T extends true>() => {};`,
        `same<Equal<DataOf<typeof reads>["now"]["stamp"], Stamp>>();`,
        "",
      ].join("\n"),
    )
    const added = await tsc()
    await rm(join(root, "app/added.ts"))
    await Bun.write(join(root, "app/transport.ts"), transport)
    expect(added.stdout).not.toContain("app/added.ts")
    expect(added.stdout).toContain("app/serialized.ts(16,")
    await Bun.write(
      join(root, "app/serialized.ts"),
      [
        ...header,
        `export const a = (await $fetch("/api/now")).at.getTime();`,
        `export const b = (await $fetch("/api/now")).price.format();`,
        `export const c = () => useData(reads).now.save();`,
        `export const d = () => useData(reads).now.stamp.at;`,
        `export const e = async () => (await getNow()).stamp.at;`,
        `export const f = () => useAsyncData(getNow).data?.stamp.at;`,
        "",
      ].join("\n"),
    )
    const wrong = await tsc()
    expect(wrong.code).not.toBe(0)
    for (const line of [8, 9, 10, 11, 12, 13]) expect(wrong.stdout).toContain(`app/serialized.ts(${line},`)
    expect(wrong.stdout).toContain(`not serializable: data.save is a function; the payload cannot carry it`)
  } finally {
    for (const file of [
      "shared/money.ts",
      "app/transport.ts",
      "app/pages/now.tsx",
      "server/now.ts",
      "app/serialized.ts",
    ])
      await rm(join(root, file), { force: true })
    await Bun.write(join(root, "server/index.ts"), index)
    await run([process.execPath, hamur, "typegen", root])
  }
}, 240_000)

test("a handler that returns the Markdown AST gives the caller the AST's own type, which MarkdownRenderer takes", async () => {
  const hamur = join(REPO, "packages/hamur/bin/hamur.ts")
  const index = await Bun.file(join(root, "server/index.ts")).text()
  await Bun.write(
    join(root, "server/ast.ts"),
    [
      `import { defineHandler } from "hamur/server";`,
      `import { parseMarkdown, type MdRoot } from "hamur/markdown";`,
      `export const getAst = defineHandler({ handler: (): { ast: MdRoot } => ({ ast: ["root", {}, ["p", {}, "hi"]] }) });`,
      `export const getParsed = defineHandler({ handler: async () => ({ ast: (await parseMarkdown("# hi")).ast }) });`,
      `export const getDocument = defineHandler({ handler: () => parseMarkdown("# hi") });`,
      "",
    ].join("\n"),
  )
  await Bun.write(join(root, "server/index.ts"), `${index}export { getAst, getDocument, getParsed } from "./ast.ts";\n`)
  try {
    expect((await run([process.execPath, hamur, "typegen", root])).code).toBe(0)
    await Bun.write(
      join(root, "app/markdown-ast.tsx"),
      [
        `import { MarkdownRenderer } from "@hamur/adapter-react/markdown";`,
        `import type { MdRoot } from "hamur/markdown";`,
        `import { getAst, getDocument, getParsed } from "#server";`,
        `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
        `const same = <_T extends true>() => {};`,
        `const value = await getAst();`,
        `same<Equal<typeof value, { ast: MdRoot }>>();`,
        `const parsed = await getParsed();`,
        `same<Equal<typeof parsed, { ast: MdRoot }>>();`,
        `const document = await getDocument();`,
        `same<Equal<typeof document.ast, MdRoot>>();`,
        `export function Page() {`,
        `  return [<MarkdownRenderer value={value.ast} />, <MarkdownRenderer value={parsed.ast} />, <MarkdownRenderer value={document.ast} />];`,
        `}`,
        "",
      ].join("\n"),
    )
    const result = await tsc()
    expect(result.stdout).toBe("")
    expect(result.code).toBe(0)
  } finally {
    for (const file of ["server/ast.ts", "app/markdown-ast.tsx"]) await rm(join(root, file), { force: true })
    await Bun.write(join(root, "server/index.ts"), index)
    await run([process.execPath, hamur, "typegen", root])
  }
}, 240_000)

metaNamesTest(
  { root: () => root, run, tsc },
  "react",
  "jsx",
  (call) => call,
  (call) => `${call}[0]`,
)

test("the route context is typed in route middleware, and a wrong value or reading fails tsc", async () => {
  const source = (user: string, type: string) =>
    [
      `import { createRouteContext, defineRouteMiddleware } from "hamur/app";`,
      `const userContext = createRouteContext<{ name: string } | null>("user", null);`,
      `export default defineRouteMiddleware((to, from, ctx) => {`,
      `  ctx.context.set(userContext, ${user});`,
      `  const viewer: ${type} = ctx.context.get(userContext);`,
      `  void viewer;`,
      `});`,
      "",
    ].join("\n")
  const file = join(root, "app/route-context.ts")
  await Bun.write(file, source(`{ name: "ada" }`, "{ name: string } | null"))
  const ok = await tsc()
  expect(ok.stdout).toBe("")
  expect(ok.code).toBe(0)
  await Bun.write(file, source("{ name: 1 }", "string"))
  const wrong = await tsc()
  expect(wrong.code).not.toBe(0)
  for (const line of [4, 5]) expect(wrong.stdout).toContain(`app/route-context.ts(${line},`)
  await rm(file)
}, 120_000)

test("parent() in parent/child.load.ts is typed from parent.load.ts; the route context is typed in middleware and load", async () => {
  const hamur = join(REPO, "packages/hamur/bin/hamur.ts")
  const files: Record<string, string[]> = {
    "app/context.ts": [
      `import { createRouteContext } from "hamur/app";`,
      `export const userContext = createRouteContext<{ name: string } | null>("user", null);`,
    ],
    "app/middleware/auth.ts": [
      `import { defineRouteMiddleware } from "hamur/app";`,
      `import { userContext } from "../context.ts";`,
      `export default defineRouteMiddleware((to, from, ctx) => { ctx.context.set(userContext, { name: "ada" }); });`,
    ],
    "app/pages/parent.tsx": [`export default function Parent() { return null; }`],
    "app/pages/parent.load.ts": [
      `import type { Route } from "./+types/parent";`,
      `export const load = (() => ({ user: { name: "ada", age: 36 } })) satisfies Route.Load;`,
    ],
    "app/pages/parent/child.tsx": [`export default function Child() { return null; }`],
    "app/pages/parent/child.load.ts": [
      `import type { Route } from "./+types/child";`,
      `import { userContext } from "../../context.ts";`,
      `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
      `const same = <_T extends true>() => {};`,
      `export const load = (async (ctx) => {`,
      `  const user = (await ctx.parent())?.user;`,
      `  same<Equal<typeof user, { name: string; age: number } | undefined>>();`,
      `  const viewer = ctx.context.get(userContext);`,
      `  same<Equal<typeof viewer, { name: string } | null>>();`,
      `  return { age: user?.age, viewer: viewer?.name };`,
      `}) satisfies Route.Load;`,
    ],
  }
  try {
    for (const [file, lines] of Object.entries(files)) await Bun.write(join(root, file), [...lines, ""].join("\n"))
    expect((await run([process.execPath, hamur, "typegen", root])).code).toBe(0)
    const ok = await tsc()
    expect(ok.stdout).toBe("")
    expect(ok.code).toBe(0)
    await Bun.write(
      join(root, "app/route-context-wrong.ts"),
      [
        `import type { Route } from "./pages/parent/+types/child";`,
        `import { userContext } from "./context.ts";`,
        `export const a = async (ctx: Route.LoadContext): Promise<string> => (await ctx.parent())!.user.age;`,
        `export const b = (ctx: Route.LoadContext) => ctx.context.set(userContext, { name: 1 });`,
        `export const c = (ctx: Route.LoadContext): string => ctx.context.get(userContext);`,
        "",
      ].join("\n"),
    )
    const wrong = await tsc()
    expect(wrong.code).not.toBe(0)
    for (const line of [3, 4, 5]) expect(wrong.stdout).toContain(`app/route-context-wrong.ts(${line},`)
  } finally {
    for (const file of [...Object.keys(files), "app/route-context-wrong.ts"])
      await rm(join(root, file), { force: true })
    await rm(join(root, "app/pages/parent"), { recursive: true, force: true })
    await rm(join(root, "app/middleware"), { recursive: true, force: true })
    await run([process.execPath, hamur, "typegen", root])
  }
}, 240_000)
