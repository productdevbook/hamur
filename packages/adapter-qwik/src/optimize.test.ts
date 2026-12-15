import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { readFile } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import type { AdapterBuildContext, TransformContext } from "hamur/adapter"
import { diagnostic } from "hamur/kit"
import type { RouteRecord } from "hamur/kit"
import { setPageFiles, setSourceDirs, stateOf } from "./build-state.ts"
import { routeFiles } from "./segments.ts"
import {
  SEGMENT,
  defaultExportFound,
  hoistedSymbols,
  optimizeFilter,
  optimizeStep,
  segmentPath,
  withExperiments,
  withoutSelfImport,
} from "./optimize.ts"

const CORE = join(import.meta.dir, "../node_modules/@qwik.dev/core")

const dirs: string[] = []
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true })
})

/** A temp app whose `@qwik.dev/core` is the adapter's install, with `files` written under it. */
async function app(files: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-qwik-step-"))
  dirs.push(root)
  await mkdir(join(root, "node_modules/@qwik.dev"), { recursive: true })
  await symlink(CORE, join(root, "node_modules/@qwik.dev/core"))
  for (const [file, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), text)
  }
  return root
}

const context = (rootDir: string, target: "client" | "server" = "client", dev = false): AdapterBuildContext => ({
  target,
  dev,
  hmr: dev,
  rootDir,
  buildDir: join(rootDir, ".hamur"),
})

const load = (id: string, target: "client" | "server" = "client", dev = false): TransformContext => ({
  id,
  loader: id.endsWith(".tsx") ? "tsx" : "js",
  target,
  dev,
})

async function run(root: string, file: string, code: string, target: "client" | "server" = "client", dev = false) {
  const id = join(root, file)
  return optimizeStep(context(root, target, dev)).transform(code, load(id, target, dev))
}

async function codeOf(root: string, file: string, code: string, target: "client" | "server" = "client", dev = false) {
  const result = await run(root, file, code, target, dev)
  if (!result || typeof result !== "object") throw new Error(`no output for ${file}`)
  return result.code
}

const COUNTER_PAGE = `import { component$, useSignal } from "@qwik.dev/core"
export default component$(() => {
  const count = useSignal(0)
  return <button onClick$={() => count.value++}>{count.value}</button>
})
`
const RELOAD =
  "if (import.meta.hot) { import.meta.hot.accept(); if (import.meta.hot.data.loaded) location.reload(); import.meta.hot.data.loaded = true }"
const REGISTER =
  /import \{ registerSymbols as ɵhamurQwikRegister \} from\s"@hamur\/adapter-qwik\/dev";\nɵhamurQwikRegister\(\{ (.*) \}\);/

async function failure(root: string, file: string, code: string, target: "client" | "server" = "client") {
  return Promise.resolve(run(root, file, code, target)).then(
    () => "no error",
    (error: unknown) => (error as Error).message,
  )
}

test("the step sees app files, generated Markdown and SVG modules, Qwik libraries and Qwik's own dist, and no loader, declaration or segment", () => {
  const root = "/srv/app"
  const filter = optimizeFilter(context(root))
  for (const id of [
    "/srv/app/app/pages/index.tsx",
    "/srv/app/app/pages/docs/intro.mdx",
    "/srv/app/app/components/counter.jsx",
    "/srv/app/app/utils/format.ts",
    "/srv/app/app/utils/format.mjs",
    "/srv/app/.hamur/markdown/post-1x2y.tsx",
    "/srv/app/.hamur/svg/logo-3c4d.jsx",
    "/srv/app/node_modules/qwik-badge/dist/badge.qwik.mjs",
    "/srv/app/node_modules/.bun/@qwik.dev+core@2.0.0-rc.6/node_modules/@qwik.dev/core/dist/core.prod.qwik.mjs",
    "/srv/app/node_modules/@qwik.dev/core/dist/serializer.prod.mjs",
  ])
    expect(filter.test(id), id).toBe(true)
  for (const id of [
    "/srv/app/app/pages/blog.load.ts",
    "/srv/app/app/types.d.ts",
    "/srv/app/app/pages/index.tsx_pages_component_d0D8azj01Iw.js",
    "/srv/app/server/routes/api.ts",
    "/srv/app/.hamur/server-components/Card-server.js",
    "/srv/app/node_modules/some-lib/dist/index.mjs",
    "/srv/app/node_modules/@qwik.dev/router/lib/index.qwik.cjs",
  ])
    expect(filter.test(id), id).toBe(false)
})

test("the step sees the component files of every package of the workspace, and not their loaders or declarations", () => {
  const filter = optimizeFilter(context("/srv/app"))
  const packages = join(import.meta.dir, "../..")
  expect(filter.test(join(packages, "content/src/adapters/qwik.tsx"))).toBe(true)
  expect(filter.test(join(packages, "adapter-qwik/src/boundary.tsx"))).toBe(true)
  expect(filter.test(join(packages, "content/src/adapters/page.ts"))).toBe(false)
})

const MDX_PAGE = `import { component$ as hamurComponent$ } from "@qwik.dev/core";
import { useHead as hamurUseHead } from "@hamur/adapter-qwik";
import { Counter } from "#app/components/counter";
function MDXContent(props = {}) {
  return <Counter {...props.x}>text</Counter>;
}
export default hamurComponent$(() => {
  hamurUseHead({ title: "A" });
  return <MDXContent />;
});
`

test("an MDX page compiles like a .tsx page: its default export is a component and its segments are named after the .mdx file", async () => {
  const root = await app({ "app/pages/docs.mdx": MDX_PAGE })
  const code = await codeOf(root, "app/pages/docs.mdx", MDX_PAGE)
  expect(code).toContain("componentQrl(")
  expect(code).toMatch(/docs\.mdx_\w+/)
})

test("an MDX page whose default export is not a component$ fails like a .tsx page", async () => {
  const root = await app()
  expect(await failure(root, "app/pages/docs.mdx", "export default function Page() { return <p /> }")).toContain(
    "the default export of a Qwik page must be a component$",
  )
})

test("with srcDir at the root the step still skips dependencies' app-shaped files and the build directory, but not Markdown modules or .qwik.mjs", () => {
  const root = "/srv/flat"
  setSourceDirs(join(root, ".hamur"), [root])
  const filter = optimizeFilter(context(root))
  for (const id of [
    "/srv/flat/pages/index.tsx",
    "/srv/flat/src/util.ts",
    "/srv/flat/.hamur/markdown/post-1x2y.tsx",
    "/srv/flat/node_modules/qwik-badge/dist/badge.qwik.mjs",
  ])
    expect(filter.test(id), id).toBe(true)
  for (const id of [
    "/srv/flat/node_modules/some-lib/dist/index.mjs",
    "/srv/flat/node_modules/some-lib/src/button.tsx",
    "/srv/flat/packages/x/node_modules/some-lib/index.js",
    "/srv/flat/.hamur/entry.ts",
    "/srv/flat/.hamur/nested/generated.tsx",
  ])
    expect(filter.test(id), id).toBe(false)
})

test("a root given through a symlink, as macOS gives /tmp, sees its files by the real path Bun reports and names them from the root", async () => {
  const real = await realpath(await app({ "app/pages/index.tsx": COUNTER_PAGE }))
  const link = `${real}-link`
  dirs.push(link)
  await symlink(real, link)
  const id = join(real, "app/pages/index.tsx")
  const ctx = context(link)
  expect(optimizeFilter(ctx).test(id)).toBe(true)
  expect(optimizeFilter(ctx).test(join(real, "node_modules/some-lib/src/button.tsx"))).toBe(false)
  expect(optimizeFilter(ctx).test(join(real, ".hamur/entry.ts"))).toBe(false)
  await optimizeStep(ctx).transform(COUNTER_PAGE, load(id))
  const origins = [...stateOf(ctx).segments.values()].map((segment) => segment.origin)
  expect(origins.length).toBeGreaterThan(0)
  expect(new Set(origins)).toEqual(new Set(["app/pages/index.tsx"]))
  const refused = await Promise.resolve(optimizeStep(ctx).transform("export default () => null", load(id))).then(
    () => "no error",
    (error: unknown) => (error as Error).message,
  )
  expect(refused).toStartWith("HAMUR_E4705 app/pages/index.tsx: the default export of a Qwik page")
})

test("__EXPERIMENTAL__ reads become true for catchBoundary and pendingBoundary and false for any other name", () => {
  expect(
    withExperiments(
      "f(__EXPERIMENTAL__.catchBoundary, __EXPERIMENTAL__.pendingBoundary, __EXPERIMENTAL__.each, __EXPERIMENTAL__.someLaterName); globalThis.__EXPERIMENTAL__ ??= p",
    ),
  ).toBe("f(true, true, false, false); globalThis.__EXPERIMENTAL__ ??= p")
})

test("a file of Qwik's dist that is not a .qwik.mjs only has its __EXPERIMENTAL__ reads replaced", async () => {
  const root = await app()
  const file = "node_modules/@qwik.dev/core/dist/serializer.prod.mjs"
  expect(await run(root, file, "export const a = __EXPERIMENTAL__.binaryState;", "server")).toBe(
    "export const a = false;",
  )
  expect(await run(root, file, "export const a = 1;", "server")).toBeNull()
})

test("an app helper with no $( and no $< passes through unchanged", async () => {
  const root = await app()
  expect(await run(root, "app/utils/format.ts", "export const format = (n: number) => `${n}`")).toBeNull()
})

test("a client page compiles to a parent module that imports its segments by name, the default export's segment named after the folder", async () => {
  const root = await app()
  const result = await run(
    root,
    "app/pages/index.tsx",
    `import { component$, useSignal } from "@qwik.dev/core"
export default component$(() => {
  const count = useSignal(0)
  return <button onClick$={() => count.value++}>{count.value}</button>
})
`,
  )
  if (!result || typeof result !== "object") throw new Error("no output")
  expect(result.loader).toBe("js")
  expect(result.code).toMatch(/componentQrl\(/)
  expect(result.code).toMatch(/import\("\.\/index\.tsx_pages_component_\w+\.js"\)/)
})

test("a segment of a file whose folder and name hold .. loads at a path without .., each relative import written from there", async () => {
  const root = await app({ "app/lib/label.ts": "export const label = (n: number) => `Photo ${n}`\n" })
  const file = "app/pages/gallery/@modal/(..)photo/[...id].tsx"
  await run(
    root,
    file,
    `import { component$, useSignal } from "@qwik.dev/core"
import { label } from "../../../../lib/label.ts"
export default component$(() => {
  const count = useSignal(1)
  return <button onClick$={() => count.value++}>{label(count.value)}</button>
})
`,
  )
  const segments = [...stateOf(context(root)).segments].filter(([, segment]) => segment.origin === file)
  expect(segments.length).toBeGreaterThan(1)
  const relativeImports: string[] = []
  for (const [path, segment] of segments) {
    expect(path).not.toContain("..")
    expect(dirname(path)).toBe(join(root, "app/pages/gallery/@modal/(.%2E)photo"))
    for (const { path: specifier } of new Bun.Transpiler({ loader: "js" }).scanImports(segment.code)) {
      if (!specifier.startsWith(".")) continue
      relativeImports.push(specifier)
      const target = resolve(dirname(path), specifier)
      if (SEGMENT.test(target)) expect(stateOf(context(root)).segments.has(segmentPath(target)), specifier).toBe(true)
      else expect(await Bun.file(target).exists(), specifier).toBe(true)
    }
  }
  expect(relativeImports).toContain("../../../../lib/label.ts")
  expect(relativeImports.find((specifier) => SEGMENT.test(specifier))).toMatch(
    /^\.\.\/\(\.\.\)photo\/\[\.\.\.id\]\.tsx_\w+\.js$/,
  )
})

test("an optimizer error fails the step with one line naming the file and the code", async () => {
  const root = await app()
  expect(
    await failure(
      root,
      "app/pages/bad.tsx",
      `import { component$ } from "@qwik.dev/core"
export default component$(() => {
  function local() {
    return 1
  }
  return <button onClick$={() => local()}>x</button>
})
`,
    ),
  ).toBe(
    diagnostic(
      {
        code: "HAMUR_E4703",
        message:
          "The Qwik optimizer reports errors:\napp/pages/bad.tsx: error C02: Reference to identifier 'local' can not be used inside a Qrl($) scope because it's a function",
      },
      {},
    ),
  )
})

test("server$ in a client file fails the build and points at #server", async () => {
  const root = await app()
  const code = `import { component$ } from "@qwik.dev/core"
import { server$ } from "@qwik.dev/router"
const hello = server$(() => "hi")
export const Hello = component$(() => <button onClick$={() => hello()}>x</button>)
`
  expect(await failure(root, "app/components/x.tsx", code)).toBe(
    diagnostic(
      {
        code: "HAMUR_E4704",
        message: "app/components/x.tsx: server$ is Qwik Router's; call a handler through #server instead",
      },
      {},
    ),
  )
  expect(await failure(root, "app/components/x.tsx", code, "server")).toBe("no error")
})

test("a page, layout, app root or error page whose default export is not a component$ fails, naming what it found", async () => {
  const root = await app()
  expect(
    await failure(root, "app/pages/about.tsx", `export default function About() {\n  return <p>about</p>\n}\n`),
  ).toBe(
    diagnostic(
      {
        code: "HAMUR_E4705",
        message: "app/pages/about.tsx: the default export of a Qwik page must be a component$ (found: function)",
      },
      {},
    ),
  )
  expect(await failure(root, "app/layouts/docs.tsx", `export default { title: "docs" }\n`)).toBe(
    diagnostic(
      {
        code: "HAMUR_E4705",
        message: "app/layouts/docs.tsx: the default export of a Qwik layout must be a component$ (found: object)",
      },
      {},
    ),
  )
  expect(await failure(root, "app/app.tsx", `export const x = 1\n`)).toBe(
    diagnostic(
      {
        code: "HAMUR_E4705",
        message: "app/app.tsx: the default export of a Qwik app root must be a component$ (found: undefined)",
      },
      {},
    ),
  )
  expect(
    await failure(
      root,
      "app/error.tsx",
      `import { component$ } from "@qwik.dev/core"\nconst ErrorPage = component$(() => <p>error</p>)\nexport default ErrorPage\n`,
    ),
  ).toBe("no error")
  expect(
    await failure(root, "app/components/plain.tsx", `export default function Plain() {\n  return <p>plain</p>\n}\n`),
  ).toBe("no error")
})

test("only the route table's files and a reserved _ file under pages/ are checked as pages", async () => {
  const root = await app()
  const app_ = join(root, "app")
  const plain = `export default function Plain() {\n  return <p>plain</p>\n}\n`
  setPageFiles(
    join(root, ".hamur"),
    routeFiles([{ name: "about", path: "/about", file: join(app_, "pages/about.tsx"), children: [] }]),
  )
  expect(await failure(root, "app/pages/about.tsx", plain)).toBe(
    diagnostic(
      {
        code: "HAMUR_E4705",
        message: "app/pages/about.tsx: the default export of a Qwik page must be a component$ (found: function)",
      },
      {},
    ),
  )
  expect(await failure(root, "app/pages/_Editor.tsx", plain)).toBe("no error")
  expect(await failure(root, "app/pages/about.test.tsx", plain)).toBe("no error")
  expect(await failure(root, "app/pages/sub/_template.tsx", plain)).toBe(
    diagnostic(
      {
        code: "HAMUR_E4705",
        message:
          "app/pages/sub/_template.tsx: the default export of a Qwik page must be a component$ (found: function)",
      },
      {},
    ),
  )
  expect(await failure(root, "app/pages/_not-found.tsx", plain)).toBe(
    diagnostic(
      {
        code: "HAMUR_E4705",
        message: "app/pages/_not-found.tsx: the default export of a Qwik page must be a component$ (found: function)",
      },
      {},
    ),
  )
})

test("the route table's files include children, slots, intercepts and the files a record points at", () => {
  const record = (file: string, rest: Partial<RouteRecord> = {}): RouteRecord => ({
    name: file,
    path: `/${file}`,
    file,
    children: [],
    ...rest,
  })
  const files = routeFiles([
    record("/p/a.tsx", {
      error: "/p/a.error.tsx",
      children: [record("/p/a/b.tsx")],
      slots: {
        modal: {
          routes: [record("/p/@modal/x.tsx")],
          default: "/p/@modal/default.tsx",
          intercepts: [record("/p/@modal/(.)y.tsx")],
        },
      },
    }),
  ])
  expect([...files].sort()).toEqual(
    [
      "/p/@modal/(.)y.tsx",
      "/p/@modal/default.tsx",
      "/p/@modal/x.tsx",
      "/p/a.error.tsx",
      "/p/a.tsx",
      "/p/a/b.tsx",
    ].sort(),
  )
})

test("the default-export reading covers each kind of value", () => {
  expect(defaultExportFound(`export default /*#__PURE__*/ componentQrl(q)`)).toBeUndefined()
  expect(defaultExportFound(`const P = /*#__PURE__*/ componentQrl(q);\nexport { P as default };`)).toBeUndefined()
  expect(defaultExportFound(`export { default } from "./other.tsx";`)).toBeUndefined()
  expect(defaultExportFound(`export default () => 1`)).toBe("function")
  expect(defaultExportFound(`export default [1]`)).toBe("array")
  expect(defaultExportFound(`export default "x"`)).toBe("string")
  expect(defaultExportFound(`export default 4`)).toBe("number")
  expect(defaultExportFound(`export default null`)).toBe("other value")
  expect(defaultExportFound(`export const a = 1`)).toBe("undefined")
})

test("the default-export reading skips comments, strings and template text, and takes an export after a comment", () => {
  expect(defaultExportFound(`/** Doc */ export default /*#__PURE__*/ componentQrl(x)`)).toBeUndefined()
  expect(defaultExportFound(`*/ export default function A() {}`)).toBe("function")
  expect(
    defaultExportFound(`const s = "export default 1";\nexport default /*#__PURE__*/ componentQrl(x)`),
  ).toBeUndefined()
  expect(
    defaultExportFound('const s = `a ${`b` + "}"} export default 1`;\nexport default componentQrl(x)'),
  ).toBeUndefined()
  expect(defaultExportFound(`export const a = 1 // export default 4`)).toBe("undefined")
  expect(defaultExportFound(`/* export default 4 */\nexport const a = 1`)).toBe("undefined")
  expect(defaultExportFound(`const re = /"/; x = a / b;\nexport default 4`)).toBe("number")
  expect(
    defaultExportFound(`/** Doc */ const P = /*#__PURE__*/ componentQrl(q);\n/** Doc */ export { P as default };`),
  ).toBeUndefined()
  expect(defaultExportFound(`/** Doc */ const P = () => 1;\nexport { P /* x */ as default };`)).toBe("function")
  expect(
    defaultExportFound(`/** Doc */ export const P = /*#__PURE__*/ componentQrl(q);\nexport default P;`),
  ).toBeUndefined()
  expect(defaultExportFound(`const s = "export { a as default }";\nexport const a = 1`)).toBe("undefined")
})

test("the dev client registers each segment of a page under its <displayName>_<hash> symbol and reloads when the module is evaluated again", async () => {
  const root = await app()
  const code = await codeOf(root, "app/pages/index.tsx", COUNTER_PAGE, "client", true)
  const symbols = hoistedSymbols(code)
  expect(
    [...symbols.keys()].some((symbol) => /^pages_component_\w+_q_e_click_\w+$/.test(symbol)),
    [...symbols.keys()].join(", "),
  ).toBe(true)
  for (const [symbol, local] of symbols) expect(local).toBe(symbol)
  const registered = REGISTER.exec(code)?.[1]
  expect(registered).toBe([...symbols].map(([symbol, local]) => `${JSON.stringify(symbol)}: ${local}`).join(", "))
  expect(code.trimEnd().endsWith(RELOAD)).toBe(true)
  expect(code).not.toMatch(/import\("\.\/index\.tsx_/)
})

test("a dev handler the server strips registers nothing, and the server and the production client register nothing", async () => {
  const root = await app()
  const server = await codeOf(root, "app/pages/index.tsx", COUNTER_PAGE, "server", true)
  expect(server).toMatch(/_noopQrlDEV\("\w+_q_e_click_\w+"/)
  expect([...hoistedSymbols(server).keys()].some((symbol) => symbol.includes("_q_e_click_"))).toBe(false)
  expect(server).not.toContain("registerSymbols")
  expect(server).not.toContain(RELOAD)
  const production = await codeOf(root, "app/pages/index.tsx", COUNTER_PAGE)
  expect(production).not.toContain("registerSymbols")
  expect(production).not.toContain(RELOAD)
})

test("an app helper the dev client compiles gets the reload; a Qwik library registers its segments without it", async () => {
  const root = await app()
  const helper = await codeOf(
    root,
    "app/utils/hello.ts",
    `import { $ } from "@qwik.dev/core"\nexport const hello = $(() => "hi")\n`,
    "client",
    true,
  )
  expect(helper).toMatch(REGISTER)
  expect(helper.trimEnd().endsWith(RELOAD)).toBe(true)
  const library = await codeOf(
    root,
    "node_modules/qwik-badge/dist/badge.qwik.mjs",
    `import { component$ } from "@qwik.dev/core"\nimport { jsx } from "@qwik.dev/core/jsx-runtime"\nexport const Badge = component$(() => jsx("b", { children: "new" }))\n`,
    "client",
    true,
  )
  expect(library).toMatch(REGISTER)
  expect(library).not.toContain(RELOAD)
})

test("the dev client compiles Qwik's own core with its self-imports rewritten, its experiments replaced and its segments registered", async () => {
  const root = await app()
  const file = "node_modules/@qwik.dev/core/dist/core.qwik.mjs"
  const code = await codeOf(root, file, await readFile(join(root, file), "utf8"), "client", true)
  expect(code).not.toMatch(/\bfrom\s"@qwik\.dev\/core";/)
  expect(code).toMatch(/^var _noopQrlDEV = \(\.\.\.args\) => \w+\(\.\.\.args\);$/m)
  expect(code).not.toMatch(/__EXPERIMENTAL__\.\w/)
  const symbols = [...hoistedSymbols(code).keys()]
  expect(
    symbols.some((symbol) => /^run_qrl_run_\w+$/.test(symbol)),
    symbols.join(", "),
  ).toBe(true)
  expect(code).toMatch(REGISTER)
  expect(code).not.toContain(RELOAD)
})

test("the self-import rewrite calls the binding the export clause names, and refuses a name the file does not export", () => {
  const code = `import { _noopQrlDEV, _fnSignal as fs } from "@qwik.dev/core";\nconst q = _noopQrlDEV("a");\nfunction _noopQrlDEV1() {}\nfunction fs1() {}\nexport { _noopQrlDEV1 as _noopQrlDEV, fs1 as _fnSignal };\n`
  expect(withoutSelfImport(code, "node_modules/@qwik.dev/core/dist/core.qwik.mjs")).toBe(
    `var _noopQrlDEV = (...args) => _noopQrlDEV1(...args);\nvar fs = (...args) => fs1(...args);\n\nconst q = _noopQrlDEV("a");\nfunction _noopQrlDEV1() {}\nfunction fs1() {}\nexport { _noopQrlDEV1 as _noopQrlDEV, fs1 as _fnSignal };\n`,
  )
  expect(() =>
    withoutSelfImport(
      `import { _missing } from "@qwik.dev/core";\nexport { a as b };\n`,
      "node_modules/@qwik.dev/core/dist/core.qwik.mjs",
    ),
  ).toThrow(
    "@hamur/adapter-qwik: node_modules/@qwik.dev/core/dist/core.qwik.mjs imports _missing from itself and does not export it",
  )
})
