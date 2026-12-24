import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

const PAGE = `import { component$, useSignal } from "@qwik.dev/core"
export default component$(() => {
  const count = useSignal(0)
  return <button onClick$={() => count.value++}>{count.value}</button>
})
`

let root: string
afterAll(() => rm(root, { recursive: true, force: true }))

test("a page and a library compile where @qwik.dev/optimizer has only its WebAssembly build", async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "hamur-qwik-wasm-")))
  await mkdir(join(root, "node_modules/@qwik.dev"), { recursive: true })
  await symlink(join(import.meta.dir, "../node_modules/@qwik.dev/core"), join(root, "node_modules/@qwik.dev/core"))
  await mkdir(join(root, "src"))
  await writeFile(join(root, "src/Counter.tsx"), PAGE)
  const from = (file: string) => JSON.stringify(join(import.meta.dir, file))
  // A process of its own: the optimizer is loaded once per process, and the other tests load the native one.
  const child = `
    import { stateOf } from ${from("build-state.ts")}
    import { compileLibrary } from ${from("library.ts")}
    import { optimizerOf, optimizeStep } from ${from("optimize.ts")}
    Object.defineProperty(process, "arch", { value: "none" })
    const [root, code] = ${JSON.stringify([root, PAGE])}
    const { modules } = await (await optimizerOf(root)).transformModules({
      input: [{ path: "a.tsx", code }], srcDir: root, transpileTs: true, transpileJsx: true,
    })
    const ctx = { target: "client", dev: false, hmr: false, rootDir: root, buildDir: root + "/.hamur" }
    const id = root + "/app/pages/index.tsx"
    const page = await optimizeStep(ctx).transform(code, { id, loader: "tsx", target: "client", dev: false })
    console.log(JSON.stringify({
      unset: modules.filter((module) => module.segment === undefined).length,
      page: page.code,
      parents: [...stateOf(ctx).segments.values()].map(({ parent }) => parent),
      library: [...(await compileLibrary(root)).keys()],
    }))
  `
  const run = Bun.spawnSync([process.execPath, "-e", child], { cwd: import.meta.dir })
  expect(run.exitCode, run.stderr.toString()).toBe(0)
  const { unset, page, parents, library } = JSON.parse(run.stdout.toString()) as {
    unset: number
    page: string
    parents: (string | null)[]
    library: string[]
  }
  expect(unset).toBe(1)
  expect(page).toContain("componentQrl")
  expect(parents.filter((parent) => parent === null)).toHaveLength(1)
  expect(parents.length).toBeGreaterThan(1)
  expect(library).toEqual([join(root, "src/Counter.tsx")])
})
