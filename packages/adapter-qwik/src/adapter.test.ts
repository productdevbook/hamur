import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { ADAPTER_CONTRACT, type AdapterBuildContext } from "hamur/adapter"

const { default: adapter } = await import("./adapter.ts")

const dirs: string[] = []
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true })
})

/** An app whose `@qwik.dev/core` is a bare `package.json`: loading its optimizer would fail, so an error here comes first. */
async function app(version: string, manifest: Record<string, unknown> = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-qwik-versions-"))
  dirs.push(root)
  const core = join(root, "node_modules/@qwik.dev/core")
  await mkdir(core, { recursive: true })
  await writeFile(
    join(core, "package.json"),
    JSON.stringify({
      name: "@qwik.dev/core",
      version,
      type: "module",
      exports: { "./package.json": "./package.json" },
    }),
  )
  await writeFile(join(root, "package.json"), JSON.stringify({ name: "app", private: true, ...manifest }))
  return root
}

const context = (rootDir: string, target: "client" | "server" = "client"): AdapterBuildContext => ({
  target,
  dev: false,
  hmr: false,
  rootDir,
  buildDir: join(rootDir, ".hamur"),
})

test("the adapter object names qwik, its contract, .tsx and .jsx, Qwik's JSX source and its one peer, and resumes", () => {
  expect(adapter.name).toBe("qwik")
  expect(adapter.contract).toBe(ADAPTER_CONTRACT)
  expect(adapter.extensions).toEqual([".tsx", ".jsx"])
  expect(adapter.jsx).toEqual({ runtime: "automatic", importSource: "@qwik.dev/core" })
  expect(adapter.peers).toEqual(["@qwik.dev/core"])
  expect(adapter.clientEntry).toBe("@hamur/adapter-qwik/client")
  expect(adapter.serverEntry).toBe("@hamur/adapter-qwik/server")
  expect(adapter.resumes).toBe(true)
})

test("the package publishes no dependency and peers on @qwik.dev/core 2.0.0-rc.6 exactly", async () => {
  const pkg = (await Bun.file(join(import.meta.dir, "../package.json")).json()) as Record<string, any>
  expect(pkg.dependencies ?? {}).toEqual({})
  expect(pkg.peerDependencies["@qwik.dev/core"]).toBe("2.0.0-rc.6")
  expect(Object.keys(pkg.exports)).toEqual([".", "./adapter", "./client", "./server", "./dev", "./manifest"])
})

test("adapter.ts imports nothing from Qwik", async () => {
  const text = await Bun.file(join(import.meta.dir, "adapter.ts")).text()
  const imports = new Bun.Transpiler({ loader: "ts" }).scanImports(text).map((entry) => entry.path)
  expect(imports.filter((path) => path.startsWith("@qwik.dev/"))).toEqual([])
})

test("an @qwik.dev/core other than the pinned candidate is one error before the optimizer loads", async () => {
  const root = await app("2.0.0-rc.5")
  expect(() => adapter.plugins!(context(root))).toThrow(
    `@hamur/adapter-qwik supports @qwik.dev/core 2.0.0-rc.6: 2.0.0-rc.5 is installed in ${root}. Install it with: bun add @qwik.dev/core@2.0.0-rc.6`,
  )
})

test("@builder.io/qwik in the app's dependencies or devDependencies is refused as Qwik 1", async () => {
  for (const field of ["dependencies", "devDependencies"]) {
    const root = await app("2.0.0-rc.6", { [field]: { "@builder.io/qwik": "1.19.2" } })
    expect(() => adapter.plugins!(context(root, "server"))).toThrow(
      "@hamur/adapter-qwik supports Qwik 2 (@qwik.dev/core); @builder.io/qwik is Qwik 1. Move the components with bunx @qwik.dev/core@2.0.0-rc.6 migrate-v2 and remove @builder.io/qwik",
    )
  }
})

test("plugins(ctx) gives the segments plugin and transforms(ctx) the optimizer step, on both sides", async () => {
  const root = await app("2.0.0-rc.6")
  for (const target of ["client", "server"] as const) {
    expect(adapter.plugins!(context(root, target)).map((plugin) => plugin.name)).toEqual(["hamur-qwik-segments"])
    expect(adapter.transforms!(context(root, target)).map((step) => step.name)).toEqual(["hamur-qwik-optimize"])
  }
})
