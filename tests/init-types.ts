import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { linkTooling } from "./utils/starter.ts"

export const REPO = join(import.meta.dir, "..")
export const bin = join(REPO, "packages/hamur/bin/hamur.ts")
let parent: string

export async function run(cwd: string, cmd: string[]) {
  const proc = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { output: stdout + stderr, code }
}

export async function starter(name: string, library: string): Promise<string> {
  const dir = join(parent, name)
  expect((await run(parent, [process.execPath, bin, "init", dir, "--framework", library])).code).toBe(0)
  await linkPackages(dir)
  await linkTooling(dir, library)
  return dir
}

function starterTypechecks(library: string) {
  describe("apps written by hamur init typecheck after typegen", () => {
    test(
      library,
      async () => {
        const dir = join(parent, `${library}-app`)
        expect((await run(parent, [process.execPath, bin, "init", dir, "--framework", library])).code).toBe(0)
        await linkPackages(dir)
        await linkTooling(dir, library)
        expect(await Bun.file(join(dir, "tsconfig.json")).json()).toEqual({
          extends: "./.hamur/tsconfig.json",
          files: [],
          include: [],
          references: ["app", "server", "shared", "node"].map((name) => ({ path: `./.hamur/tsconfig.${name}.json` })),
        })
        const typecheck = await run(dir, [process.execPath, "run", "typecheck"])
        expect(typecheck.output).toContain("Type check passed")
        expect(typecheck.code).toBe(0)
        if (library === "angular")
          expect(await Bun.file(join(dir, ".hamur/tsconfig.app.json")).json()).toMatchObject({
            compilerOptions: { noEmit: true },
            angularCompilerOptions: { strictTemplates: true },
          })
        // No Hamur plugin and no `paths` entry: Bun and tsc read #app/ and #shared/ from package.json imports.
        await Bun.write(join(dir, "shared/twice.ts"), `export const twice = (n: number) => n * 2;\n`)
        await Bun.write(join(dir, "app/half.ts"), `export const half = (n: number) => n / 2;\n`)
        await Bun.write(
          join(dir, "test/imports.test.ts"),
          `import { expect, test } from "bun:test";\nimport { twice } from "#shared/twice.ts";\nimport { half } from "#app/half.ts";\n\ntest("imports", () => expect(half(twice(3))).toBe(3));\n`,
        )
        const tests = await run(dir, [process.execPath, "test", "test/imports.test.ts"])
        expect(tests.output).toContain("1 pass")
        expect(tests.code).toBe(0)
        expect(await run(dir, [process.execPath, "run", "typecheck"])).toMatchObject({ code: 0 })
      },
      180_000,
    )
  })
}

function wrongComponent(library: string) {
  if (library !== "vue" && library !== "svelte" && library !== "angular") return
  const pages = {
    vue: [
      "app/pages/index.vue",
      `<script setup lang="ts">\nconst bad: number = "x";\n</script>\n\n<template><p>{{ bad }}</p></template>\n`,
    ],
    svelte: ["app/pages/index.svelte", `<script lang="ts">\n  const bad: number = "x";\n</script>\n\n<p>{bad}</p>\n`],
    angular: [
      "app/pages/index.ts",
      `import { Component } from "@angular/core"\n\n@Component({ template: \`<p>{{ missing }}</p>\` })\nexport default class Home {}\n`,
    ],
  }
  const [file, source] = pages[library] as [string, string]
  describe("the vue, svelte and angular starters type-check their components", () => {
    test(`${library}: a wrong type in ${file} fails bun run typecheck and names the file`, async () => {
      const dir = await starter(`${library}-wrong`, library)
      await Bun.write(join(dir, file), source)
      const typecheck = await run(dir, [process.execPath, "run", "typecheck"])
      expect(typecheck.code).not.toBe(0)
      expect(typecheck.output).toContain(file.split("/").pop()!)
      if (library === "angular") expect(typecheck.output).toContain("error TS2339")
    }, 120_000)
  })
}

function routeData(library: string) {
  if (library !== "react" && library !== "vue") return
  describe("useRuntimeConfig and useFetch are typed from the config and the server routes", () => {
    test(`${library}: a public key and a route's data have their types, a wrong annotation fails`, async () => {
      const dir = await starter(`${library}-typed`, library)
      await Bun.write(
        join(dir, "hamur.config.ts"),
        `import { defineConfig } from "hamur";\n\nexport default defineConfig({ framework: "${library}", runtimeConfig: { public: { siteName: "x" } } });\n`,
      )
      await Bun.write(
        join(dir, "server/search.ts"),
        `import { defineHandler } from "hamur/server";\nexport const search = defineHandler({ route: "/api/search", method: "GET", handler: () => ({ results: ["a"] as string[] }) });\n`,
      )
      await Bun.write(
        join(dir, "server/index.ts"),
        `${await Bun.file(join(dir, "server/index.ts")).text()}export { search } from "./search.ts";\n`,
      )
      const value = library === "vue" ? ".value" : ""
      const page = (lines: string[]) =>
        [
          `import { useFetch, useRuntimeConfig } from "@hamur/adapter-${library}";`,
          `interface Foo { foo: number }`,
          `export function check() {`,
          ...lines.map((line) => `  ${line}`),
          `}`,
          "",
        ].join("\n")
      await Bun.write(
        join(dir, "app/check.ts"),
        page([
          `const site: string = useRuntimeConfig().public.siteName;`,
          `const base: string = useRuntimeConfig().app.baseURL;`,
          `const results: string[] | undefined = useFetch("/api/search").data${value}?.results;`,
          `const foo: number | undefined = useFetch<Foo>("/api/x").data${value}?.foo;`,
          `const none: unknown = useFetch("/not-a-route").data${value};`,
          `return [site, base, results, foo, none];`,
        ]),
      )
      const ok = await run(dir, [process.execPath, "run", "typecheck"])
      expect(ok.output).not.toContain("error")
      expect(ok.code).toBe(0)
      await Bun.write(
        join(dir, "app/check.ts"),
        page([
          `const n: number = useRuntimeConfig().public.siteName;`,
          `const missing = useFetch("/api/search").data${value}?.nope;`,
          `return [n, missing];`,
        ]),
      )
      const wrong = await run(dir, [process.execPath, "run", "typecheck"])
      expect(wrong.code).not.toBe(0)
      expect(wrong.output).toContain("check.ts(4,")
      expect(wrong.output).toContain("TS2322")
      expect(wrong.output).toContain("check.ts(5,")
    }, 120_000)
  })
}

const hook = (library: string, name: "RuntimeConfig" | "App") => `${library === "angular" ? "inject" : "use"}${name}`

function configShape(library: string) {
  describe("useRuntimeConfig().public is the generated shape", () => {
    test(`${library}: a config key is typed and a misspelt one fails`, async () => {
      const dir = await starter(`${library}-config-shape`, library)
      await Bun.write(
        join(dir, "hamur.config.ts"),
        `import { defineConfig } from "hamur";\n\nexport default defineConfig({ framework: "${library}", runtimeConfig: { public: { apiBase: "/api", theme: { color: "teal" } } }${library === "solid" ? `, typescript: { tsConfig: { jsxImportSource: "@solidjs/web" } }` : ""} });\n`,
      )
      const check = (expectError: boolean) =>
        [
          `import { ${hook(library, "RuntimeConfig")} } from "@hamur/adapter-${library}";`,
          `export function check() {`,
          `  const color: string = ${hook(library, "RuntimeConfig")}().public.theme.color;`,
          `  const base: string = ${hook(library, "RuntimeConfig")}().public.apiBase;`,
          ...(expectError ? [`  // @ts-expect-error`] : []),
          `  ${hook(library, "RuntimeConfig")}().public.colour;`,
          ...(expectError ? [`  // @ts-expect-error`] : []),
          `  ${hook(library, "RuntimeConfig")}().public.apiBsae;`,
          `  return [color, base];`,
          `}`,
          "",
        ].join("\n")
      await Bun.write(join(dir, "app/check.ts"), check(true))
      const ok = await run(dir, [process.execPath, "run", "typecheck"])
      // svelte-check ends a clean human-format run with "found 0 errors"; it prints machine format only under CLAUDECODE=1.
      expect(ok.output).not.toMatch(/\berror\b/i)
      expect(ok.code).toBe(0)
      await Bun.write(join(dir, "app/check.ts"), check(false))
      const wrong = await run(dir, [process.execPath, "run", "typecheck"])
      expect(wrong.code).not.toBe(0)
      expect(wrong.output).toContain("colour")
      expect(wrong.output).toContain("apiBsae")
    }, 120_000)
  })
}

function pluginProvide(library: string) {
  describe("a plugin's provide is typed on useApp() after typegen", () => {
    test(`${library}: the provided function has its parameter types and a misspelt key fails`, async () => {
      const dir = await starter(`${library}-plugin-provide`, library)
      await Bun.write(
        join(dir, "app/plugins/track.ts"),
        `import { definePlugin } from "hamur/app";\n\nexport default definePlugin(() => ({ provide: { track: (event: string, count: number) => \`\${event}:\${count}\` } }));\n`,
      )
      const check = (expectError: boolean) =>
        [
          `import { ${hook(library, "App")} } from "@hamur/adapter-${library}";`,
          `export function check() {`,
          `  const out: string = ${hook(library, "App")}().track("x", 1);`,
          ...(expectError ? [`  // @ts-expect-error`] : []),
          `  ${hook(library, "App")}().track("x", "y");`,
          ...(expectError ? [`  // @ts-expect-error`] : []),
          `  ${hook(library, "App")}().trak;`,
          `  return out;`,
          `}`,
          "",
        ].join("\n")
      await Bun.write(join(dir, "app/check.ts"), check(true))
      const ok = await run(dir, [process.execPath, "run", "typecheck"])
      expect(ok.output).not.toMatch(/\berror\b/i)
      expect(ok.code).toBe(0)
      await Bun.write(join(dir, "app/check.ts"), check(false))
      const wrong = await run(dir, [process.execPath, "run", "typecheck"])
      expect(wrong.code).not.toBe(0)
      expect(wrong.output).toContain("trak")
      expect(wrong.output).toContain(library === "angular" ? "check.ts:5:" : "check.ts(5,")
    }, 120_000)
  })
}

function namedLink(library: string) {
  const to = (param: string) => `{ name: "blog-slug", params: { ${param}: "x" } }`
  const jsx = (library: string) => (param: string) =>
    `import { Link } from "@hamur/adapter-${library}";\n\nexport default function Links() {\n  return <Link to={${to(param)}}>Post</Link>;\n}\n`
  const pages: Record<string, { file: string; source(param: string): string }> = {
    react: { file: "app/pages/links.tsx", source: jsx("react") },
    preact: { file: "app/pages/links.tsx", source: jsx("preact") },
    solid: { file: "app/pages/links.tsx", source: jsx("solid") },
    html: {
      file: "app/pages/links.ts",
      source: (param) =>
        `import { Link } from "@hamur/adapter-html";\n\nexport default function Links(): string {\n  return Link({ to: ${to(param)}, children: "Post" });\n}\n`,
    },
    vue: {
      file: "app/pages/links.vue",
      source: (param) =>
        `<script setup lang="ts">\nimport { Link } from "@hamur/adapter-vue";\n</script>\n\n<template><Link :to='${to(param)}'>Post</Link></template>\n`,
    },
    svelte: {
      file: "app/pages/links.svelte",
      source: (param) =>
        `<script lang="ts">\n  import { Link } from "@hamur/adapter-svelte";\n</script>\n\n<Link to={${to(param)}}>Post</Link>\n`,
    },
    angular: {
      file: "app/pages/links.ts",
      source: (param) =>
        `import { Component } from "@angular/core"\nimport { Link } from "@hamur/adapter-angular"\n\n@Component({ imports: [Link], template: \`<a [hamurLink]='${to(param)}'>Post</a>\` })\nexport default class Links {}\n`,
    },
  }
  describe("Link takes a named route checked against the generated route names", () => {
    test(`${library}: a right param typechecks and a wrong param name fails`, async () => {
      const { file, source } = pages[library]!
      const dir = await starter(`${library}-named-link`, library)
      await Bun.write(join(dir, file), source("slug"))
      const ok = await run(dir, [process.execPath, "run", "typecheck"])
      expect(ok.output).not.toMatch(/\berror\b/i)
      expect(ok.code).toBe(0)
      await Bun.write(join(dir, file), source("slg"))
      const wrong = await run(dir, [process.execPath, "run", "typecheck"])
      expect(wrong.code).not.toBe(0)
      expect(wrong.output).toContain(file.split("/").pop()!)
    }, 120_000)
  })
}

function routeTypesFile(library: string) {
  if (library !== "vue" && library !== "svelte") return
  const load = `import type { Route } from "./+types/[slug]";\n\nexport const load = (({ params }) => ({ title: params.slug.toUpperCase() })) satisfies Route.Load;\n`
  const pages = {
    vue: {
      file: "app/pages/blog/[slug].vue",
      source: (slug: string) =>
        `<script setup lang="ts">\nimport { useData } from "@hamur/adapter-vue";\nimport type { Route } from "./+types/[slug]";\n\nconst data = useData<Route.Name>();\nconst slug: ${slug} = ({} as Route.Params).slug;\n</script>\n\n<template><h1>{{ data.title }} {{ slug }}</h1></template>\n`,
    },
    svelte: {
      file: "app/pages/blog/[slug].svelte",
      source: (slug: string) =>
        `<script lang="ts">\n  import { useData } from "@hamur/adapter-svelte";\n  import type { Route } from "./+types/[slug]";\n\n  const data = useData<Route.Name>();\n  const slug: ${slug} = ({} as Route.Params).slug;\n</script>\n\n<h1>{data.value.title} {slug}</h1>\n`,
    },
  }
  const { file, source } = pages[library]
  describe("a route types file imports in a component's script", () => {
    test(`${library}: Route.Params and useData<Route.Name>() typecheck, a wrong param type fails`, async () => {
      const dir = await starter(`${library}-route-types-file`, library)
      await Bun.write(join(dir, "app/pages/blog/[slug].load.ts"), load)
      await Bun.write(join(dir, file), source("string"))
      const ok = await run(dir, [process.execPath, "run", "typecheck"])
      expect(ok.output).not.toMatch(/\berror\b/i)
      expect(ok.code).toBe(0)
      await Bun.write(join(dir, file), source("number"))
      const wrong = await run(dir, [process.execPath, "run", "typecheck"])
      expect(wrong.code).not.toBe(0)
      expect(wrong.output).toContain("[slug]")
      expect(wrong.output).toMatch(/TS2322|not assignable/)
    }, 120_000)
  })
}

function routeTypes(library: string) {
  if (library !== "react" && library !== "preact") return
  describe("useData and useRoute follow the generated route types", () => {
    test(`${library}: useData takes a route name, useRoute narrows params by name, a wrong name fails`, async () => {
      const dir = await starter(`${library}-route-types`, library)
      await Bun.write(
        join(dir, "app/pages/blog/[slug].tsx"),
        `export default function Post() {\n  return <h1>post</h1>;\n}\n`,
      )
      await Bun.write(
        join(dir, "app/pages/blog/[slug].load.ts"),
        `import type { Load } from "hamur/app";\n\nexport const load = (({ params }) => ({ title: String(params.slug) })) satisfies Load;\n`,
      )
      const page = (lines: string[]) =>
        [
          `import { useData, useRoute } from "@hamur/adapter-${library}";`,
          `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
          `const same = <_T extends true>() => {};`,
          `export function check() {`,
          ...lines.map((line) => `  ${line}`),
          `}`,
          "",
        ].join("\n")
      await Bun.write(
        join(dir, "app/check.ts"),
        page([
          `const title: string = useData<"blog-slug">().title;`,
          `const free = useData<{ a: 1 }>();`,
          `same<Equal<typeof free, { a: 1 }>>();`,
          `const route = useRoute();`,
          `same<Equal<string extends typeof route.name ? true : false, false>>();`,
          `const named: typeof route.name = "blog-slug";`,
          `if (route.name === "blog-slug") {`,
          `  const slug: string = route.params.slug;`,
          `  return [title, free, slug, named];`,
          `}`,
          `return [title, free, named];`,
        ]),
      )
      const ok = await run(dir, [process.execPath, "run", "typecheck"])
      expect(ok.output).not.toContain("error")
      expect(ok.code).toBe(0)
      await Bun.write(join(dir, "app/check.ts"), page([`const nope = useData<"nope">();`, `return nope;`]))
      const wrong = await run(dir, [process.execPath, "run", "typecheck"])
      expect(wrong.code).not.toBe(0)
      expect(wrong.output).toContain("check.ts(5,")
    }, 120_000)
  })
}

/** Registers the type checks of one library's starter. Each library has its own test file, so that they run in parallel. */
export function initTypes(library: string): void {
  beforeAll(async () => {
    parent = await mkdtemp(join(tmpdir(), "hamur-init-types-"))
  })
  afterAll(() => rm(parent, { recursive: true, force: true }))

  starterTypechecks(library)
  wrongComponent(library)
  routeData(library)
  configShape(library)
  pluginProvide(library)
  namedLink(library)
  routeTypesFile(library)
  routeTypes(library)
}
