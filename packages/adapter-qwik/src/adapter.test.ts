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
  expect(Object.keys(pkg.exports)).toEqual([
    ".",
    "./adapter",
    "./diagnostics",
    "./markdown",
    "./markdown-tree",
    "./client",
    "./server",
    "./dev",
    "./manifest",
    "./component/server",
    "./component/client",
  ])
})

test("the adapter writes the modules of SVG files, Markdown pages, server-only and client-only components", () => {
  expect(adapter.svgComponent).toBeDefined()
  expect(adapter.markdownComponent).toBeDefined()
  expect(adapter.serverComponent!.module({ name: "Card", target: "server", file: "/app/Card.server.tsx" })).toEqual({
    contents: `import { serverComponent } from "@hamur/adapter-qwik/component/server";\nimport component from "/app/Card.server.tsx";\nexport default serverComponent("Card", component);\n`,
    extension: ".js",
  })
  expect(adapter.serverComponent!.module({ name: "Card", target: "client" }).contents).toBe(
    `import { serverComponent } from "@hamur/adapter-qwik/component/client";\nexport default serverComponent("Card");\n`,
  )
  expect(adapter.clientComponent!.module({ name: "Map", target: "client", file: "/app/Map.client.tsx" }).contents).toBe(
    `import { clientComponent } from "@hamur/adapter-qwik/component/client";\nexport default clientComponent(() => import("/app/Map.client.tsx"));\n`,
  )
  expect(adapter.clientComponent!.module({ name: "Map", target: "server" }).contents).toBe(
    `import { clientComponent } from "@hamur/adapter-qwik/component/server";\nexport default clientComponent("Map");\n`,
  )
  for (const name of ["islandEntry", "keepAliveOutlet", "shells"]) expect(adapter).not.toHaveProperty(name)
})

test("the root exports the client parts and none of the names Qwik cannot do", async () => {
  const text = await Bun.file(join(import.meta.dir, "index.ts")).text()
  const names = new Bun.Transpiler({ loader: "ts" }).scan(text).exports
  for (const name of [
    "ClientOnly",
    "DevOnly",
    "Await",
    "useDeferred",
    "Time",
    "useId",
    "useHydrated",
    "useMarkdownPage",
    "Island",
  ])
    expect(names).toContain(name)
  for (const name of [
    "MarkdownRenderer",
    "defineLazyHydrationComponent",
    "onPrehydrate",
    "ServerIsland",
    "ClientFallback",
    "onPageActivated",
    "onPageDeactivated",
  ])
    expect(names).not.toContain(name)
})

test("adapter.ts imports nothing from Qwik", async () => {
  const text = await Bun.file(join(import.meta.dir, "adapter.ts")).text()
  const imports = new Bun.Transpiler({ loader: "ts" }).scanImports(text).map((entry) => entry.path)
  expect(imports.filter((path) => path.startsWith("@qwik.dev/"))).toEqual([])
})

test("an @qwik.dev/core other than the pinned candidate is one error before the optimizer loads", async () => {
  const root = await app("2.0.0-rc.5")
  expect(() => adapter.plugins!(context(root))).toThrow(
    `HAMUR_E4701 @hamur/adapter-qwik supports @qwik.dev/core 2.0.0-rc.6: 2.0.0-rc.5 is installed in ${root}. Install it with: bun add @qwik.dev/core@2.0.0-rc.6`,
  )
})

test("@builder.io/qwik in the app's dependencies or devDependencies is refused as Qwik 1", async () => {
  for (const field of ["dependencies", "devDependencies"]) {
    const root = await app("2.0.0-rc.6", { [field]: { "@builder.io/qwik": "1.19.2" } })
    expect(() => adapter.plugins!(context(root, "server"))).toThrow(
      "HAMUR_E4702 @hamur/adapter-qwik supports Qwik 2 (@qwik.dev/core); @builder.io/qwik is Qwik 1. Move the components with bunx @qwik.dev/core@2.0.0-rc.6 migrate-v2 and remove @builder.io/qwik",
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

test("@hamur/adapter-qwik/manifest imported outside a Hamur build is HAMUR_E4710", async () => {
  await expect(import("./manifest.ts")).rejects.toThrow(
    "HAMUR_E4710 @hamur/adapter-qwik/manifest is written by the adapter's build plugin; import it only from code that Hamur builds",
  )
})
