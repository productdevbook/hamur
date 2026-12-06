import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import type { AdapterBuildContext, TransformContext } from "hamur/adapter"
import { setSourceDirs } from "./build-state.ts"
import { defaultExportFound, optimizeFilter, optimizeStep, withExperiments } from "./optimize.ts"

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

const context = (rootDir: string, target: "client" | "server" = "client"): AdapterBuildContext => ({
  target,
  dev: false,
  hmr: false,
  rootDir,
  buildDir: join(rootDir, ".hamur"),
})

const load = (id: string, target: "client" | "server" = "client"): TransformContext => ({
  id,
  loader: id.endsWith(".tsx") ? "tsx" : "js",
  target,
  dev: false,
})

async function run(root: string, file: string, code: string, target: "client" | "server" = "client") {
  const id = join(root, file)
  return optimizeStep(context(root, target)).transform(code, load(id, target))
}

async function failure(root: string, file: string, code: string, target: "client" | "server" = "client") {
  return Promise.resolve(run(root, file, code, target)).then(
    () => "no error",
    (error: unknown) => (error as Error).message,
  )
}

test("the step sees app files, generated Markdown modules, Qwik libraries and Qwik's own dist, and no loader, declaration or segment", () => {
  const root = "/srv/app"
  const filter = optimizeFilter(context(root))
  for (const id of [
    "/srv/app/app/pages/index.tsx",
    "/srv/app/app/components/counter.jsx",
    "/srv/app/app/utils/format.ts",
    "/srv/app/app/utils/format.mjs",
    "/srv/app/.hamur/markdown/post-1x2y.tsx",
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
    "/srv/app/node_modules/some-lib/dist/index.mjs",
    "/srv/app/node_modules/@qwik.dev/router/lib/index.qwik.cjs",
  ])
    expect(filter.test(id), id).toBe(false)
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
    "app/pages/bad.tsx: error C02: Reference to identifier 'local' can not be used inside a Qrl($) scope because it's a function",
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
    "app/components/x.tsx: server$ is Qwik Router's; call a handler through #server instead",
  )
  expect(await failure(root, "app/components/x.tsx", code, "server")).toBe("no error")
})

test("a page, layout, app root or error page whose default export is not a component$ fails, naming what it found", async () => {
  const root = await app()
  expect(
    await failure(root, "app/pages/about.tsx", `export default function About() {\n  return <p>about</p>\n}\n`),
  ).toBe("app/pages/about.tsx: the default export of a Qwik page must be a component$ (found: function)")
  expect(await failure(root, "app/layouts/docs.tsx", `export default { title: "docs" }\n`)).toBe(
    "app/layouts/docs.tsx: the default export of a Qwik layout must be a component$ (found: object)",
  )
  expect(await failure(root, "app/app.tsx", `export const x = 1\n`)).toBe(
    "app/app.tsx: the default export of a Qwik app root must be a component$ (found: undefined)",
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
