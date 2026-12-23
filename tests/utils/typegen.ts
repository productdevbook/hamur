import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./app.ts"
import { restoreFixtureAfterEach } from "./restore.ts"
import { posixOutput } from "./paths.ts"

const REPO = join(import.meta.dir, "../..")

/** vue-tsc loads the TypeScript 6 JavaScript API, which typescript 7 does not ship; the vue example installs both. Run by its shebang: under bun it does not load `.vue` files. */
export const VUE_TSC = join(REPO, "examples/vue-basic/node_modules/vue-tsc/bin/vue-tsc.js")

/** A test runs the checker before and after a mistake: the second run checks what the changed file reaches, not the whole program. */
export const INCREMENTAL = ["--incremental", "--tsBuildInfoFile", "node_modules/.tsbuildinfo"]

export interface TypegenFixture {
  root(): string
  run(cmd: string[]): Promise<{ stdout: string; code: number }>
  tsc(): Promise<{ stdout: string; code: number }>
}

/** Every file below `dir`, relative to it, `/`-separated and sorted. */
export async function filesBelow(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(dir.length + 1)
        .replace(/\\/g, "/"),
    )
    .sort()
}

/**
 * A `typegen-<library>` fixture copied to a temp dir with the packages linked; its `tsconfig.json` extends the generated one.
 * Registers the tests every typegen fixture shares: `hamur typegen` writes what is committed, and the app typechecks.
 * `checker` replaces `tsc`: a program that imports `@hamur/adapter-vue` needs vue-tsc to read the adapter's `.vue` components.
 */
export function typegenFixture(
  dir: string,
  options: { compilerOptions?: Record<string, unknown>; checker?: string } = {},
): TypegenFixture {
  let root = ""
  const run = async (cmd: string[]) => {
    // Windows runs no shebang: a script that is not Bun's own executable goes to Node.
    const proc = Bun.spawn(process.platform === "win32" && cmd[0] !== process.execPath ? ["node", ...cmd] : cmd, {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, NO_COLOR: "1" },
    })
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    return { stdout: posixOutput(stdout + stderr), code }
  }
  const tsc = () =>
    run([
      ...(options.checker ? [options.checker] : [process.execPath, join(REPO, "node_modules/typescript/bin/tsc")]),
      "--noEmit",
      "-p",
      "tsconfig.json",
      ...INCREMENTAL,
    ])

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "hamur-typegen-"))
    await cp(dir, root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|generated)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    await Bun.write(
      join(root, "tsconfig.json"),
      JSON.stringify({
        extends: "./generated/tsconfig.json",
        compilerOptions: { ...options.compilerOptions, typeRoots: [join(REPO, "node_modules/@types")] },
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
    const written = await filesBelow(join(root, "generated"))
    expect(written).toEqual(await filesBelow(join(dir, "generated")))
    for (const file of written)
      expect(await Bun.file(join(root, "generated", file)).text()).toBe(
        await Bun.file(join(dir, "generated", file)).text(),
      )
  }, 120_000)

  test("the app typechecks against the generated types", async () => {
    const result = await tsc()
    expect(result.stdout).toBe("")
    expect(result.code).toBe(0)
  }, 120_000)

  return { root: () => root, run, tsc }
}

/** Gives `blog/[slug]` of the copy a load file, whose types nothing else in the fixture has; the restore after the test takes it away. */
export async function addLoadFile({ root, run }: Pick<TypegenFixture, "root" | "run">): Promise<void> {
  await Bun.write(
    join(root(), "app/pages/blog/[slug].load.ts"),
    [
      `import type { LoadHead } from "hamur/app";`,
      `import type { Route } from "./+types/[slug]";`,
      `export const load = (({ params }) => ({ slug: params.slug, words: 3 })) satisfies Route.Load;`,
      `export const head = (({ data, params }) => {`,
      `  const slug: string = params.slug;`,
      `  // @ts-expect-error the load does not return \`nope\``,
      `  data.nope;`,
      `  return { title: \`\${data.slug} \${data.words} \${slug}\` };`,
      `}) satisfies LoadHead<typeof load>;`,
      "",
    ].join("\n"),
  )
  const { code, stdout } = await run([process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "typegen", root()])
  if (code !== 0) throw new Error(stdout)
}

/**
 * `app/pages/blog/route-types.ts` beside `blog/[slug]` reads its route types file: `Route.Params` is typed, `docs/[...path]`'s
 * param is a `string[]`, and `useData(reads)` gives the data of its handler (`read` turns the adapter's return into the value).
 * A wrong param and a wrong data field fail `tsc`. A second test has `ctx.params`, `Route.LoadData` and `useData<Route.Name>()` of a load file.
 */
export function routeTypesTest(fixture: TypegenFixture, library: string, read: (expression: string) => string): void {
  const header = [
    `import { useData } from "@hamur/adapter-${library}";`,
    `import type { Route } from "./+types/[slug]";`,
    `import type { Route as Docs } from "../docs/+types/[...path]";`,
    `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
    `const same = <_T extends true>() => {};`,
  ]
  const check = async (right: string[], wrong: string[]): Promise<string[]> => {
    const file = join(fixture.root(), "app/pages/blog/route-types.ts")
    await Bun.write(file, [...header, ...right, ""].join("\n"))
    const ok = await fixture.tsc()
    expect(ok.stdout).toBe("")
    expect(ok.code).toBe(0)
    await Bun.write(file, [...header, ...wrong, ""].join("\n"))
    const failed = await fixture.tsc()
    expect(failed.code).not.toBe(0)
    await rm(file)
    return failed.stdout
      .split("\n")
      .filter((line) => line.startsWith("app/pages/blog/route-types.ts("))
      .map((line) => line.replace(/^app\/pages\/blog\/route-types\.ts\((\d+),\d+\): error (TS\d+).*$/, "$1 $2"))
  }

  test(`the route types file types ${library}'s params, and useData its reads; a wrong param or field fails tsc`, async () => {
    const reads = [
      `import { param, read } from "@hamur/adapter-${library}";`,
      `import { loadBlogSlug } from "#server";`,
      `const reads = { post: read(loadBlogSlug, { slug: param("slug") }) };`,
    ]
    const errors = await check(
      [
        `same<Equal<Route.Params, { slug: string }>>();`,
        `same<Equal<Docs.Params["path"], string[]>>();`,
        ...reads,
        `export function checkReads() {`,
        `  const { post } = ${read("useData(reads)")};`,
        `  same<Equal<typeof post, { slug: string; words: number }>>();`,
        `  // @ts-expect-error`,
        `  return ${read("useData(reads)")}.post.nope;`,
        `}`,
      ],
      [
        `export const slug = ({} as Route.Params).nope;`,
        `export const path: number = ({} as Docs.Params).path;`,
        ...reads,
        `export const count: string = ${read("useData(reads)")}.post.words;`,
      ],
    )
    expect(errors).toEqual(["6 TS2339", "7 TS2322", "11 TS2322"])
  }, 120_000)

  test(`the route types file types ${library}'s load and useData of a load file; a wrong param or field fails tsc`, async () => {
    await addLoadFile(fixture)
    const errors = await check(
      [
        `export const load = ((ctx: Route.LoadContext) => ctx.params.slug.toUpperCase()) satisfies Route.Load;`,
        `same<Equal<Route.LoadData, { slug: string; words: number }>>();`,
        `export function check() {`,
        `  const data = ${read("useData<Route.Name>()")};`,
        `  same<Equal<typeof data, { slug: string; words: number }>>();`,
        `  // @ts-expect-error`,
        `  return ${read("useData<Route.Name>()")}.nope;`,
        `}`,
      ],
      [
        `export const load = ((ctx: Route.LoadContext) => ctx.params.nope) satisfies Route.Load;`,
        `export const words: string = ${read("useData<Route.Name>()")}.words;`,
      ],
    )
    expect(errors).toEqual(["6 TS2339", "7 TS2322"])
  }, 120_000)
}

/** svelte-check from the svelte example, run by its shebang as vue-tsc is. */
export const SVELTE_CHECK = join(REPO, "examples/svelte-basic/node_modules/svelte-check/bin/svelte-check")

type LinkTo = { to: string } | { expr: string }

/** One `Link` per line; its text is `BAD` where the target must fail the check. */
const LINKS: Array<LinkTo & { bad?: true }> = [
  { to: "/blog/a?x=1#c" },
  { to: "/search/" },
  { to: "/docs/a/b" },
  { to: "/api/search" },
  { to: "https://example.com" },
  { to: "mailto:a@example.com" },
  { to: "//cdn.example.com/x" },
  { to: "about" },
  { to: "?page=2" },
  { to: "#top" },
  { to: "/blog/%C3%BCber" },
  { to: "/searc%68" },
  { expr: "{ name: 'blog-slug', params: { slug: 'a' } }" },
  { expr: "next" },
  { expr: "`/blog/${slug}`" },
  { expr: "`/${slug}`" },
  { to: "/blgo/a", bad: true },
  { to: "/searchx", bad: true },
  { expr: "`/blgo/${slug}`", bad: true },
  { to: "javascript:alert(1)", bad: true },
  { to: "ftp://x.test/a", bad: true },
]

export type LinkForm = "jsx" | "html" | "vue" | "svelte"

const COMPONENTS: Record<
  LinkForm,
  { file: string; source(links: string[]): string; link(to: LinkTo, text: string): string }
> = {
  jsx: {
    file: "app/typed-links.tsx",
    source: (links) =>
      [
        `import { Link } from "@hamur/adapter-LIBRARY";`,
        `declare const next: string;`,
        `declare const slug: string;`,
        `export default function Links() {`,
        `  return (`,
        `    <nav>`,
        ...links.map((link) => `      ${link}`),
        `    </nav>`,
        `  );`,
        `}`,
        "",
      ].join("\n"),
    link: (to, text) => ("to" in to ? `<Link to="${to.to}">${text}</Link>` : `<Link to={${to.expr}}>${text}</Link>`),
  },
  html: {
    file: "app/typed-links.ts",
    source: (links) =>
      [
        `import { Link } from "@hamur/adapter-html";`,
        `declare const next: string;`,
        `declare const slug: string;`,
        `export const links = [`,
        ...links.map((link) => `  ${link},`),
        `];`,
        "",
      ].join("\n"),
    link: (to, text) => `Link({ to: ${"to" in to ? JSON.stringify(to.to) : to.expr}, children: "${text}" })`,
  },
  vue: {
    file: "app/typed-links.vue",
    source: (links) =>
      [
        `<script setup lang="ts">`,
        `import { Link } from "@hamur/adapter-vue";`,
        `declare const next: string;`,
        `declare const slug: string;`,
        `</script>`,
        ``,
        `<template>`,
        `  <nav>`,
        ...links.map((link) => `    ${link}`),
        `  </nav>`,
        `</template>`,
        "",
      ].join("\n"),
    link: (to, text) => ("to" in to ? `<Link to="${to.to}">${text}</Link>` : `<Link :to="${to.expr}">${text}</Link>`),
  },
  svelte: {
    file: "app/typed-links.svelte",
    source: (links) =>
      [
        `<script lang="ts">`,
        `  import { Link } from "@hamur/adapter-svelte";`,
        `  const { next, slug }: { next: string; slug: string } = $props();`,
        `</script>`,
        ``,
        `<nav>`,
        ...links.map((link) => `  ${link}`),
        `</nav>`,
        "",
      ].join("\n"),
    link: (to, text) => ("to" in to ? `<Link to="${to.to}">${text}</Link>` : `<Link to={${to.expr}}>${text}</Link>`),
  },
}

const ROUTER_LINES = [
  `import { navigateTo, redirect, type AppPath, type LinkTarget } from "hamur/app";`,
  `import { useRouter } from "@hamur/adapter-LIBRARY";`,
  `declare const next: string;`,
  `declare const slug: string;`,
  `declare const external: boolean;`,
  `export function go() {`,
  `  const router = useRouter();`,
  `  void router.navigate("/blog/a");`,
  `  void router.navigate(next);`,
  `  void router.navigate(\`/blog/\${slug}\`);`,
  `  void router.navigate("https://x.test", { external: true });`,
  `  void router.navigate("https://x.test", { external });`,
  `  void router.navigate({ name: "blog-slug", params: { slug: "a" } }, { replace: true });`,
  `  void router.replace("/search?x=1");`,
  `  void router.push("/");`,
  `  void router.prefetch("/docs/a");`,
  `  void navigateTo("/blog/a");`,
  `  void navigateTo("https://x.test", { external: true });`,
  `  void navigateTo("mailto:a@x.test", { external: true });`,
  `  void router.navigate("/\\\\x.test", { external: true });`,
  `  void router.navigate("/blgo/a"); // BAD`,
  `  void router.replace("/blgo/a"); // BAD`,
  `  void router.prefetch("/blgo/a"); // BAD`,
  `  void router.navigate("https://x.test"); // BAD`,
  `  void navigateTo("https://x.test"); // BAD`,
  `  void router.navigate("/\\\\x.test"); // BAD`,
  `  void router.navigate("javascript:alert(1)", { external: true }); // BAD`,
  `}`,
  `export const menu = [{ name: "index" }, "/blog/a#top", "https://example.com", "about", "?page=2", next] satisfies readonly LinkTarget[];`,
  `export const paths = ["/blog/a#top", "/search?x=1"] satisfies readonly AppPath[];`,
  `export const steer = () => {`,
  `  if (next === "a") throw redirect("/blog/a", 301);`,
  `  if (next === "b") throw redirect("https://x.test", { external: true });`,
  `  if (next === "c") throw redirect(next);`,
  `  if (next === "d") throw redirect("mailto:a@x.test", { external: true }); // BAD`,
  `  throw redirect("/nope"); // BAD`,
  `};`,
  `export const external302 = () => redirect("https://x.test"); // BAD`,
  `export const wrongPaths = ["/blgo"] satisfies readonly AppPath[]; // BAD`,
  "",
]

export function errorLines(output: string, file: string): number[] {
  const escaped = file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const tsc = new RegExp(`^${escaped}\\((\\d+),\\d+\\): error`, "gm")
  const svelte = new RegExp(`ERROR "${escaped}" (\\d+):\\d+`, "g")
  return [...new Set([...output.matchAll(tsc), ...output.matchAll(svelte)].map((match) => Number(match[1])))].sort(
    (a, b) => a - b,
  )
}

export const badLines = (source: string): number[] =>
  source.split("\n").flatMap((line, index) => (line.includes("BAD") ? [index + 1] : []))

/**
 * A string target of `Link`, `navigate`, `replace`, `prefetch`, `navigateTo` or `redirect` that no route can match fails on its
 * own line, as does an external target `navigate`, `navigateTo` or `redirect` gets without `{ external: true }`, a scheme `app.linkProtocols`
 * does not list and a `redirect` to a URL that is not `http(s)://`; what the run time takes compiles.
 * `svelteCheck` checks the `.svelte` file with svelte-check, which `tsc` does not read.
 */
export function typedPathsTest(
  fixture: TypegenFixture,
  library: string,
  form: LinkForm,
  options: { svelteCheck?: boolean } = {},
): void {
  test(`${library}'s Link, useRouter, navigateTo and redirect check string targets against the route table`, async () => {
    const { file, source, link } = COMPONENTS[form]
    const view = source(LINKS.map((to) => link(to, to.bad ? "BAD" : "ok"))).replaceAll("LIBRARY", library)
    const router = ROUTER_LINES.join("\n").replaceAll("LIBRARY", library)
    await Bun.write(join(fixture.root(), file), view)
    await Bun.write(join(fixture.root(), "app/typed-router.ts"), router)
    const result = await fixture.tsc()
    const checked = options.svelteCheck
      ? await fixture.run([
          SVELTE_CHECK,
          "--tsconfig",
          "./tsconfig.json",
          "--output",
          "machine",
          "--threshold",
          "error",
        ])
      : result
    await rm(join(fixture.root(), file))
    await rm(join(fixture.root(), "app/typed-router.ts"))
    expect(errorLines(result.stdout, "app/typed-router.ts")).toEqual(badLines(router))
    expect(errorLines(checked.stdout, file)).toEqual(badLines(view))
  }, 120_000)
}

const USE_FETCH_OK = [
  `export const created = useFetch("/api/posts", { method: "POST", body: { title: "x" } });`,
  `export const lower = useFetch("/api/posts", { method: "post", body: { title: "x" } });`,
  `export const lazy = useLazyFetch("/api/posts", { method: "POST", body: { title: "x" } });`,
  `export const getter = useFetch(() => "/api/posts", { method: "POST", body: { title: "x" } });`,
  `export const search = useFetch("/api/search");`,
  `export const withDefault = useFetch("/api/search", { default: () => ({ results: [] as string[] }) });`,
  `export const withTransform = useFetch("/api/posts", { method: "POST", body: { title: "x" }, transform: () => 1 });`,
  `export const typed = useFetch<{ id: string }>("/api/posts", { method: "POST", body: 1 });`,
  `export const typedBase = useFetch<{ id: string }>("/api/posts", { method: "POST", baseURL: "/v2", body: { title: "x" } });`,
  `export const external = useFetch("/api/posts", { method: "POST", baseURL: "https://external.example", body: { other: 1 } });`,
  `declare const method: string;`,
  `export const dynamicMethod = useFetch("/api/posts", { method, body: 1 });`,
  `declare const url: string;`,
  `export const dynamicUrl = useFetch(url, { method: "POST", body: 1 });`,
  `declare const either: "/api/posts" | "/elsewhere";`,
  `export const union = useFetch(either, { method: "POST", body: 1 });`,
  `export const untyped = useFetch("/not-a-route", { method: "POST", body: 1 });`,
  `export const head = useFetch("/api/search", { method: "HEAD" });`,
  `export const given: FetchOptions = { method: "POST", body: { title: 1 } };`,
  `export const loose = useFetch("/api/posts", given);`,
  `export const made = createUseFetch({ baseURL: "/api" });`,
  `export const viaMade = made("/posts", { method: "POST", body: 1 });`,
  `export const madeMethod = createUseFetch({ method: "POST" })("/api/posts", { body: { title: "x" } });`,
  `export const madeBody = createUseFetch({ body: { title: "x" } })("/api/posts", { method: "POST" });`,
  `export const madeQuery = createUseFetch({ query: { q: "x" } })("/api/items");`,
  `export const madeBase = createUseFetch({ baseURL: "https://external.example" })("/api/posts", { method: "POST", body: { other: 1 } });`,
  `export const madeFn = createUseFetch((options) => ({ ...options, method: "POST" }))("/api/posts", { body: { title: "x" } });`,
  `declare const variable: UseFetchOptions;`,
  `export const fromVariable = useFetch("/api/posts", variable);`,
  `declare const typedVariable: UseFetchOptions<{ id: string }, { id: string }, never, undefined>;`,
  `export const fromTypedVariable = useFetch("/api/posts", typedVariable);`,
  `export const query = useFetch("/api/items", { query: { q: "x" } });`,
  `export const queryPage = useFetch("/api/items", { query: { q: "x", page: 2 } });`,
  `export const getterBody = useFetch("/api/posts", { method: "POST", body: () => ({ title: "x" }) });`,
  `export const getterQuery = useFetch("/api/items", { query: () => ({ q: "x" }) });`,
  `declare const reactive: () => { q: string };`,
  `export const accessorQuery = useFetch("/api/items", { query: reactive });`,
]

const USE_FETCH_WRONG: [string, string][] = [
  [`useFetch("/api/posts", { method: "POST", body: { title: 1 } });`, "'number' is not assignable to type"],
  [`useFetch("/api/posts", { method: "post", body: { title: 1 } });`, "'number' is not assignable to type"],
  [`useLazyFetch("/api/posts", { method: "POST", body: { title: 1 } });`, "'number' is not assignable to type"],
  [`useFetch("/api/posts", { method: "POST", body: { title: "x", nope: 1 } });`, "'nope' does not exist"],
  [
    `useFetch("/api/posts", { method: "POST", body: { title: 1 }, transform: () => 1 });`,
    "'number' is not assignable to type",
  ],
  [`useFetch(() => "/api/posts", { method: "POST", body: { title: 1 } });`, "'number' is not assignable to type"],
  [`useFetch("/api/posts", { method: "POST", body: {} });`, "title"],
  [`useFetch("/api/items", { query: { q: "x", nope: 1 } });`, "nope"],
  [`useFetch("/api/items", { query: { q: 1 } });`, "not assignable"],
  [`useFetch("/api/items", { query: { page: 1 } });`, "q"],
  [`useFetch("/api/items", { query: () => ({ q: 1 }) });`, "not assignable"],
  [`useFetch("/api/posts", { method: "POST", body: () => ({ title: 1 }) });`, "not assignable"],
]

/**
 * `useFetch` and `useLazyFetch` check `body` and `query` of a literal call to a route with an `input` as `$fetch` does; a type
 * argument, a `baseURL`, a string method or URL and a URL union stay loose; a known-wrong literal call fails on its own line.
 * `extra` and `extraWrong` are the calls of one adapter's reactive forms (Vue refs and getters).
 */
export function useFetchInputTest(
  fixture: TypegenFixture,
  library: string,
  options: { imports?: string[]; extra?: string[]; extraWrong?: [string, string][] } = {},
): void {
  test(`${library}'s useFetch checks body and query of a literal call against the route's input; every other call stays loose`, async () => {
    const header = [
      `import { createUseFetch, useFetch, useLazyFetch } from "@hamur/adapter-${library}";`,
      `import type { FetchOptions } from "hamur/app";`,
      `import type { UseFetchOptions } from "@hamur/adapter-${library}";`,
      ...(options.imports ?? []),
    ]
    const file = join(fixture.root(), "app/use-fetch-input.ts")
    await Bun.write(file, [...header, ...USE_FETCH_OK, ...(options.extra ?? []), ""].join("\n"))
    const ok = await fixture.tsc()
    expect(ok.stdout).toBe("")
    expect(ok.code).toBe(0)
    const wrong = [...USE_FETCH_WRONG, ...(options.extraWrong ?? [])]
    await Bun.write(
      file,
      [...header, ...wrong.map(([line], index) => `export const w${index} = ${line}`), ""].join("\n"),
    )
    const result = await fixture.tsc()
    await rm(file)
    expect(result.code).not.toBe(0)
    const errors = new Map<number, string>()
    let current = 0
    for (const line of result.stdout.split("\n")) {
      const at = /^app\/use-fetch-input\.ts\((\d+),\d+\): error/.exec(line)
      if (at) current = Number(at[1])
      else if (!line.startsWith(" ")) current = 0
      if (current) errors.set(current, `${errors.get(current) ?? ""}${line}\n`)
    }
    expect([...errors.keys()].sort((a, b) => a - b)).toEqual(wrong.map((_, index) => header.length + index + 1))
    for (const [index, [, reason]] of wrong.entries()) expect(errors.get(header.length + index + 1)).toContain(reason)
  }, 120_000)
}
