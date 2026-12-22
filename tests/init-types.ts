import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import { posixOutput } from "./utils/paths.ts"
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

/** What a test adds to the starter, and the wrong version of the same files. */
interface Part {
  /** Entries of `runtimeConfig.public`. */
  config?: string
  valid?: Record<string, string>
  wrong?: Record<string, string>
  /** The mistakes are in Angular templates, which ngc reads only when every `.ts` file is right. */
  template?: boolean
}

type Kind = "valid" | "wrong" | "template"

/**
 * One type check reads the whole program, so the tests of a library share an app with every valid part and one with every wrong
 * one. A test asserts the error lines of its own files.
 */
function sharedStarter(library: string) {
  const parts: Part[] = []
  const checks = new Map<Kind, ReturnType<typeof run>>()

  const typecheck = async (kind: Kind) => {
    const dir = await starter(`${library}-${kind}`, library)
    const config = parts.flatMap((part) => part.config ?? []).join(", ")
    await Bun.write(
      join(dir, "hamur.config.ts"),
      `import { defineConfig } from "hamur";\n\nexport default defineConfig(() => ({ framework: "${library}", runtimeConfig: { public: { ${config} } }${library === "solid" ? `, typescript: { tsConfig: { jsxImportSource: "@solidjs/web" } }` : ""} }));\n`,
    )
    for (const { valid, wrong, template } of parts) {
      const wanted = kind !== "valid" && (kind === "template") === Boolean(template)
      for (const [file, source] of Object.entries({ ...valid, ...(wanted ? wrong : {}) }))
        await Bun.write(join(dir, file), source)
    }
    return run(dir, [process.execPath, "run", "typecheck"])
  }
  const check = (kind: Kind) => {
    let checked = checks.get(kind)
    if (!checked) checks.set(kind, (checked = typecheck(kind)))
    return checked
  }

  return {
    library,
    add: (part: Part) => void parts.push(part),
    /** Starts the type checks the tests below ask for, so that they run beside the tests that build a starter of their own. */
    warm() {
      const kinds = new Set<Kind>(["valid"])
      for (const part of parts) if (part.wrong) kinds.add(part.template ? "template" : "wrong")
      for (const kind of kinds) check(kind).catch(() => {})
    },
    async expectValid() {
      const { output, code } = await check("valid")
      // svelte-check ends a clean human-format run with "found 0 errors"; it prints machine format only under CLAUDECODE=1.
      expect(output).not.toMatch(/\berror\b/i)
      expect(code).toBe(0)
    },
    /** The error lines of `file` with the wrong parts in. */
    async wrongLines(file: string, template = false): Promise<string> {
      const { output, code } = await check(template ? "template" : "wrong")
      expect(code).not.toBe(0)
      const lines = posixOutput(output)
        .split("\n")
        .filter((line) => line.includes(`${file}(`) || line.includes(`${file}:`))
      expect(lines, output).not.toBeEmpty()
      return lines.join("\n")
    },
  }
}

type SharedStarter = ReturnType<typeof sharedStarter>

function starterTypechecks(app: SharedStarter) {
  const { library } = app
  // No Hamur plugin and no `paths` entry: Bun and tsc read #app/ and #shared/ from package.json imports.
  const imports = {
    "shared/twice.ts": `export const twice = (n: number) => n * 2;\n`,
    "app/half.ts": `export const half = (n: number) => n / 2;\n`,
    "test/imports.test.ts": `import { expect, test } from "bun:test";\nimport { twice } from "#shared/twice.ts";\nimport { half } from "#app/half.ts";\n\ntest("imports", () => expect(half(twice(3))).toBe(3));\n`,
  }
  app.add({ valid: imports })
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
        if (library === "qwik")
          expect(await Bun.file(join(dir, ".hamur/tsconfig.app.json")).json()).toMatchObject({
            compilerOptions: { jsx: "react-jsx", jsxImportSource: "@qwik.dev/core", moduleResolution: "bundler" },
          })
        if (library === "angular")
          expect(await Bun.file(join(dir, ".hamur/tsconfig.app.json")).json()).toMatchObject({
            compilerOptions: { noEmit: true },
            angularCompilerOptions: { strictTemplates: true },
          })
        for (const [file, source] of Object.entries(imports)) await Bun.write(join(dir, file), source)
        const tests = await run(dir, [process.execPath, "test", "test/imports.test.ts"])
        expect(tests.output).toContain("1 pass")
        expect(tests.code).toBe(0)
      },
      180_000,
    )
    test(`${library}: with every valid part of the tests below added`, () => app.expectValid(), 180_000)
  })
}

function wrongComponent(app: SharedStarter) {
  const { library } = app
  if (library !== "vue" && library !== "svelte" && library !== "angular" && library !== "qwik") return
  const pages = {
    qwik: [
      "app/pages/index.tsx",
      `import { component$ } from "@qwik.dev/core"\n\nexport default component$(() => {\n  const bad: number = "x"\n  return <p>{bad}</p>\n})\n`,
    ],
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
  const template = library === "angular"
  app.add({ wrong: { [file]: source }, template })
  describe("the vue, svelte, angular and qwik starters type-check their components", () => {
    test(`${library}: a wrong type in ${file} fails bun run typecheck and names the file`, async () => {
      const wrong = await app.wrongLines(file, template)
      if (library === "angular") expect(wrong).toContain("error TS2339")
    }, 120_000)
  })
}

function routeData(app: SharedStarter) {
  const { library } = app
  if (library !== "react" && library !== "vue") return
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
  app.add({
    config: `siteName: "x"`,
    valid: {
      "server/search.ts": `import { defineHandler } from "hamur/server";\nexport const search = defineHandler({ route: "/api/search", method: "GET", handler: () => ({ results: ["a"] as string[] }) });\n`,
      "server/index.ts": `export { hello } from "./hello.ts";\nexport { search } from "./search.ts";\n`,
      "app/route-data.ts": page([
        `const site: string = useRuntimeConfig().public.siteName;`,
        `const base: string = useRuntimeConfig().app.baseURL;`,
        `const results: string[] | undefined = useFetch("/api/search").data${value}?.results;`,
        `const foo: number | undefined = useFetch<Foo>("/api/x").data${value}?.foo;`,
        `const none: unknown = useFetch("/not-a-route").data${value};`,
        `return [site, base, results, foo, none];`,
      ]),
    },
    wrong: {
      "app/route-data.ts": page([
        `const n: number = useRuntimeConfig().public.siteName;`,
        `const missing = useFetch("/api/search").data${value}?.nope;`,
        `return [n, missing];`,
      ]),
    },
  })
  describe("useRuntimeConfig and useFetch are typed from the config and the server routes", () => {
    test(`${library}: a public key and a route's data have their types, a wrong annotation fails`, async () => {
      await app.expectValid()
      const wrong = await app.wrongLines("app/route-data.ts")
      expect(wrong).toContain("route-data.ts(4,")
      expect(wrong).toContain("TS2322")
      expect(wrong).toContain("route-data.ts(5,")
    }, 120_000)
  })
}

const hook = (library: string, name: "RuntimeConfig" | "App") => `${library === "angular" ? "inject" : "use"}${name}`

function configShape(app: SharedStarter) {
  const { library } = app
  if (library === "qwik") return
  const source = (expectError: boolean) =>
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
  app.add({
    config: `apiBase: "/api", theme: { color: "teal" }`,
    valid: { "app/config-shape.ts": source(true) },
    wrong: { "app/config-shape.ts": source(false) },
  })
  describe("useRuntimeConfig().public is the generated shape", () => {
    test(`${library}: a config key is typed and a misspelt one fails`, async () => {
      await app.expectValid()
      const wrong = await app.wrongLines("app/config-shape.ts")
      expect(wrong).toContain("colour")
      expect(wrong).toContain("apiBsae")
    }, 120_000)
  })
}

function pluginProvide(app: SharedStarter) {
  const { library } = app
  if (library === "qwik") return
  const source = (expectError: boolean) =>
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
  app.add({
    valid: {
      "app/plugins/track.ts": `import { definePlugin } from "hamur/app";\n\nexport default definePlugin(() => ({ provide: { track: (event: string, count: number) => \`\${event}:\${count}\` } }));\n`,
      "app/plugin-provide.ts": source(true),
    },
    wrong: { "app/plugin-provide.ts": source(false) },
  })
  describe("a plugin's provide is typed on useApp() after typegen", () => {
    test(`${library}: the provided function has its parameter types and a misspelt key fails`, async () => {
      await app.expectValid()
      const wrong = await app.wrongLines("app/plugin-provide.ts")
      expect(wrong).toContain("trak")
      expect(wrong).toContain(library === "angular" ? "plugin-provide.ts:5:" : "plugin-provide.ts(5,")
    }, 120_000)
  })
}

function namedLink(app: SharedStarter) {
  const { library } = app
  const to = (param: string) => `{ name: "blog-slug", params: { ${param}: "x" } }`
  if (library === "qwik") return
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
  const { file, source } = pages[library]!
  const template = library === "angular"
  app.add({ valid: { [file]: source("slug") }, wrong: { [file]: source("slg") }, template })
  describe("Link takes a named route checked against the generated route names", () => {
    test(`${library}: a right param typechecks and a wrong param name fails`, async () => {
      await app.expectValid()
      await app.wrongLines(file, template)
    }, 120_000)
  })
}

function routeTypesFile(app: SharedStarter) {
  const { library } = app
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
  app.add({
    valid: { "app/pages/blog/[slug].load.ts": load, [file]: source("string") },
    wrong: { [file]: source("number") },
  })
  describe("a route types file imports in a component's script", () => {
    test(`${library}: Route.Params and useData<Route.Name>() typecheck, a wrong param type fails`, async () => {
      await app.expectValid()
      expect(await app.wrongLines(file)).toMatch(/TS2322|not assignable/)
    }, 120_000)
  })
}

function routeTypes(app: SharedStarter) {
  const { library } = app
  if (library !== "react" && library !== "preact") return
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
  app.add({
    valid: {
      "app/pages/blog/[slug].tsx": `export default function Post() {\n  return <h1>post</h1>;\n}\n`,
      "app/pages/blog/[slug].load.ts": `import type { Load } from "hamur/app";\n\nexport const load = (({ params }) => ({ title: String(params.slug) })) satisfies Load;\n`,
      "app/route-types.ts": page([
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
    },
    wrong: { "app/route-types.ts": page([`const nope = useData<"nope">();`, `return nope;`]) },
  })
  describe("useData and useRoute follow the generated route types", () => {
    test(`${library}: useData takes a route name, useRoute narrows params by name, a wrong name fails`, async () => {
      await app.expectValid()
      expect(await app.wrongLines("app/route-types.ts")).toContain("route-types.ts(5,")
    }, 120_000)
  })
}

/** The page that declares its data in `reads` and writes no type, as each library writes it. */
const READS_PAGES: Record<string, { file: string; source(key: string, input: string): string }> = {
  react: { file: "app/pages/posts/[id].tsx", source: readsJsx("react") },
  preact: { file: "app/pages/posts/[id].tsx", source: readsJsx("preact") },
  solid: {
    file: "app/pages/posts/[id].tsx",
    source: (key, input) => `import { param, read, useData, useHead } from "@hamur/adapter-solid"
import { readPost } from "#server"

export const reads = { post: read(readPost, { ${input}: param("id") }) }

export default function Post() {
  const data = useData(reads)
  useHead(() => ({ title: data().post.title }))
  return <h1>{data().post.${key}}</h1>
}
`,
  },
  qwik: {
    file: "app/pages/posts/[id].tsx",
    source: (key, input) => `import { component$ } from "@qwik.dev/core"
import { param, read, useData } from "@hamur/adapter-qwik"
import { readPost } from "#server"

export const reads = { post: read(readPost, { ${input}: param("id") }) }

export default component$(() => {
  const data = useData(reads)
  return <h1>{data.value.post.${key}}</h1>
})
`,
  },
  vue: {
    file: "app/pages/posts/[id].vue",
    source: (key, input) => `<script lang="ts">
import { param, read } from "@hamur/adapter-vue"
import { readPost } from "#server"

export const reads = { post: read(readPost, { ${input}: param("id") }) }
</script>

<script setup lang="ts">
import { useData, useHead } from "@hamur/adapter-vue"

const data = useData(reads)
useHead({ title: () => data.value.post.title })
</script>

<template>
  <h1>{{ data.post.${key} }}</h1>
</template>
`,
  },
  svelte: {
    file: "app/pages/posts/[id].svelte",
    source: (key, input) => `<script module lang="ts">
  import { param, read } from "@hamur/adapter-svelte"
  import { readPost } from "#server"

  export const reads = { post: read(readPost, { ${input}: param("id") }) }
</script>

<script lang="ts">
  import { useData, useHead } from "@hamur/adapter-svelte"

  const data = useData(reads)
  useHead(() => ({ title: data.value.post.title }))
</script>

<h1>{data.value.post.${key}}</h1>
`,
  },
  angular: {
    file: "app/pages/posts/[id].ts",
    source: (key, input) => `import { Component } from "@angular/core"
import { injectData, param, read } from "@hamur/adapter-angular"
import { readPost } from "#server"

export const reads = { post: read(readPost, { ${input}: param("id") }) }

@Component({ template: \`<h1>{{ data().post.${key} }}</h1>\` })
export default class Post {
  readonly data = injectData(reads)
}
`,
  },
  html: {
    file: "app/pages/posts/[id].ts",
    source: (key, input) => `import { param, read, useData, useHead } from "@hamur/adapter-html"
import { readPost } from "#server"
import { escapeHtml } from "../../utils/escape.ts"

export const reads = { post: read(readPost, { ${input}: param("id") }) }

export default function Post(): string {
  const { post } = useData(reads)
  useHead({ title: post.title })
  return "<h1>" + escapeHtml(post.${key}) + "</h1>"
}
`,
  },
}

function readsJsx(library: string) {
  return (
    key: string,
    input: string,
  ) => `import { Await, param, read, searchParam, useData, useHead } from "@hamur/adapter-${library}"
import { listReviews, readPost } from "#server"

export const reads = {
  post: read(readPost, { ${input}: param("id") }),
  reviews: read(listReviews, { id: param("id"), after: searchParam<string | undefined>("after") }, { lazy: true }),
}

export default function Post() {
  const { post, reviews } = useData(reads)
  useHead({ title: post.title })
  return (
    <article>
      <h1>{post.${key}}</h1>
      <Await resolve={reviews} fallback={<p>Loading reviews</p>}>
        {(list) => <p>{list.map((review) => review.stars.toFixed(1)).join(" ")}</p>}
      </Await>
    </article>
  )
}
`
}

function pageReads(app: SharedStarter) {
  const { library } = app
  const { file, source } = READS_PAGES[library]!
  const search = library === "react" || library === "vue" ? `export { search } from "./search.ts"\n` : ""
  app.add({
    valid: {
      "server/posts.ts": `import { notFound } from "hamur/app"
import { defineHandler, std } from "hamur/server"

const posts = [{ id: "a", title: "A", at: new Date(0) }]

export const readPost = defineHandler({
  method: "GET",
  input: std.object({ id: std.string() }),
  async handler({ id }) {
    const post = posts.find((post) => post.id === id)
    if (!post) notFound("No such post")
    return post
  },
})

export const listReviews = defineHandler({
  method: "GET",
  input: std.object({ id: std.string(), after: std.optional(std.string()) }),
  handler: () => [{ stars: 5 }],
})
`,
      "server/index.ts": `export { hello } from "./hello.ts"\nexport { getPost } from "./post.ts"\nexport { listReviews, readPost } from "./posts.ts"\n${search}`,
      [file]: source("title", "id"),
    },
  })
  // ngc reads a template only when every .ts file is right, so its misspelled input key is a file of the wrong app and its data key one of the template app.
  const angular = library === "angular"
  app.add({ wrong: { [file]: source(angular ? "title" : "titel", "idd") } })
  if (angular) app.add({ wrong: { [file]: source("titel", "id") }, template: true })
  describe("a page that declares its reads writes no type", () => {
    test(`${library}: its data is typed, and a misspelled key of the data or of an input fails`, async () => {
      await app.expectValid()
      const wrong = await app.wrongLines(file)
      expect(wrong).toContain("idd")
      expect(angular ? await app.wrongLines(file, true) : wrong).toContain("titel")
    }, 120_000)
  })
}

function mdxImport(app: SharedStarter) {
  const { library } = app
  // Vue's component type, `Component`, checks no props.
  if (!["react", "preact", "solid", "qwik"].includes(library)) return
  const source = (props: string) =>
    `import Guide from "./content/guide.mdx";\n\nexport const guide = () => <Guide ${props} />;\n`
  app.add({
    valid: { "app/content/guide.mdx": "# Guide\n", "app/mdx-use.tsx": source("components={{}}") },
    wrong: { "app/mdx-use.tsx": source(`heading="x"`) },
  })
  describe("the default export of an .mdx import is a component that takes components", () => {
    test(`${library}: a prop it does not take fails the typecheck`, async () => {
      await app.expectValid()
      expect(await app.wrongLines("app/mdx-use.tsx")).toContain("TS2322")
    }, 120_000)
  })
}

/** Registers the type checks of one library's starter. Each library has its own test file, so that they run in parallel. */
export function initTypes(library: string): SharedStarter {
  beforeAll(async () => {
    parent = await mkdtemp(join(tmpdir(), "hamur-init-types-"))
    app.warm()
  })
  afterAll(() => rm(parent, { recursive: true, force: true }))

  const app = sharedStarter(library)
  starterTypechecks(app)
  wrongComponent(app)
  routeData(app)
  configShape(app)
  pluginProvide(app)
  namedLink(app)
  routeTypesFile(app)
  routeTypes(app)
  mdxImport(app)
  pageReads(app)
  return app
}
