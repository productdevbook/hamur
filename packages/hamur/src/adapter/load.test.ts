import { afterEach, expect, test } from "bun:test"
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { adapterLabel, adapterPackage, loadAdapter, loadIslandLibraries } from "./load.ts"
import { ADAPTER_CONTRACT } from "./index.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })))
})

async function pkg(root: string, name: string, files: Record<string, string>, extra: object = {}) {
  const dir = join(root, "node_modules", name)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, "package.json"), JSON.stringify({ name, version: "1.0.0", type: "module", ...extra }))
  for (const [file, content] of Object.entries(files)) await writeFile(join(dir, file), content)
}

async function app(peers: string[], installed: string[], name = "fake") {
  const root = await mkdtemp(join(tmpdir(), "hamur-adapter-"))
  dirs.push(root)
  await pkg(
    root,
    `@hamur/adapter-${name}`,
    {
      "adapter.js": `export default { name: "fake", contract: 1, extensions: [".fake"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: ${JSON.stringify(peers)} };`,
    },
    { exports: { "./adapter": "./adapter.js" } },
  )
  for (const peer of installed) await pkg(root, peer, { "index.js": "export {};" }, { main: "index.js" })
  return root
}

test("loads @hamur/adapter-<framework>/adapter from the app root", async () => {
  const root = await app(["lib-a"], ["lib-a"])
  const adapter = await loadAdapter(root, "fake")
  expect(adapter.name).toBe("fake")
  expect(adapter.extensions).toEqual([".fake"])
})

test("scoped peers are found", async () => {
  const root = await app(["@scope/lib"], ["@scope/lib"])
  expect((await loadAdapter(root, "fake")).peers).toEqual(["@scope/lib"])
})

test("missing peers produce one error listing them and the install command", async () => {
  const root = await app(["lib-a", "lib-b", "lib-c"], ["lib-b"])
  const error = await loadAdapter(root, "fake").catch((e: Error) => e)
  expect(error).toBeInstanceOf(Error)
  const message = (error as Error).message
  expect(message).toContain("lib-a, lib-c")
  expect(message).not.toContain("lib-b")
  expect(message).toContain("bun add lib-a lib-c")
})

test("a missing adapter package names the install command", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-adapter-"))
  dirs.push(root)
  await expect(loadAdapter(root, "nothing")).rejects.toThrow("bun add @hamur/adapter-nothing")
})

test("an adapter whose name differs from the framework is rejected", async () => {
  const root = await app([], [])
  await pkg(
    root,
    "@hamur/adapter-other",
    { "adapter.js": `export default { name: "fake", contract: 1, extensions: [], peers: [] };` },
    { exports: { "./adapter": "./adapter.js" } },
  )
  await expect(loadAdapter(root, "other")).rejects.toThrow('declares name "fake"')
})

test("a non-adapter default export is rejected", async () => {
  const root = await app([], [])
  await pkg(
    root,
    "@hamur/adapter-bad",
    { "adapter.js": `export default 42;` },
    { exports: { "./adapter": "./adapter.js" } },
  )
  await expect(loadAdapter(root, "bad")).rejects.toThrow("defineAdapter()")
})

test("ADAPTER_CONTRACT is 1, and an adapter without a contract or with another one is refused with its file", async () => {
  expect(ADAPTER_CONTRACT).toBe(1)
  const root = await app([], [])
  await pkg(
    root,
    "@hamur/adapter-none",
    { "adapter.js": `export default { name: "none", extensions: [], peers: [] };` },
    { exports: { "./adapter": "./adapter.js" } },
  )
  await pkg(
    root,
    "@hamur/adapter-lit",
    { "adapter.js": `export default { name: "lit", contract: 2, extensions: [], peers: [] };` },
    { exports: { "./adapter": "./adapter.js" } },
  )
  const none = join(root, "node_modules/@hamur/adapter-none/adapter.js")
  const lit = join(root, "node_modules/@hamur/adapter-lit/adapter.js")
  await expect(loadAdapter(root, "none")).rejects.toThrow(
    `@hamur/adapter-none/adapter (${none}) sets no contract; this hamur supports adapter contract 1`,
  )
  await expect(loadAdapter(root, "lit")).rejects.toThrow(
    `Adapter "lit" (${lit}) implements contract 2; this hamur supports 1`,
  )
})

test("an adapter given by path is loaded with the same checks, and its errors name the path", async () => {
  // A second app root: Bun caches a failed resolve of lit-core for the first one.
  const root = await app([], [])
  const file = join(root, "lit/adapter.js")
  await mkdir(join(root, "lit"), { recursive: true })
  await writeFile(
    file,
    `export default { name: "lit", contract: 1, extensions: [".lit"], clientEntry: "c", serverEntry: "s", peers: ["lit-core"] };`,
  )
  await expect(loadAdapter(root, "lit", { from: file })).rejects.toThrow(
    `${file} needs packages that are not installed in ${root}: lit-core. Install them with: bun add lit-core`,
  )
  const installed = await app([], [])
  const installedFile = join(installed, "lit/adapter.js")
  await mkdir(join(installed, "lit"), { recursive: true })
  await writeFile(
    installedFile,
    `export default { name: "lit", contract: 1, extensions: [".lit"], clientEntry: "c", serverEntry: "s", peers: ["lit-core"] };`,
  )
  await pkg(installed, "lit-core", { "index.js": "export {};" }, { main: "index.js" })
  expect((await loadAdapter(installed, "lit", { from: installedFile })).extensions).toEqual([".lit"])
  await expect(loadAdapter(installed, "dom", { from: installedFile })).rejects.toThrow(
    `${installedFile} declares name "lit" but the config selects framework "dom"`,
  )
  const missing = join(installed, "nowhere/adapter.js")
  await expect(loadAdapter(installed, "lit", { from: missing })).rejects.toThrow(
    `Cannot find the adapter "${missing}" from ${installed}, which addAdapter registered for framework "lit"`,
  )
})

test("the contract is checked before the shape, so an adapter of another contract is told so whatever it holds", async () => {
  const root = await app([], [])
  await pkg(
    root,
    "@hamur/adapter-old",
    { "adapter.js": `export default { name: "old", contract: 2 };` },
    { exports: { "./adapter": "./adapter.js" } },
  )
  await expect(loadAdapter(root, "old")).rejects.toThrow(
    `Adapter "old" (${join(root, "node_modules/@hamur/adapter-old/adapter.js")}) implements contract 2; this hamur supports 1`,
  )
})

test("a package from resolves from the registering module's directory first, then from the app root", async () => {
  const root = await app([], [])
  const base = join(root, "mods/lit")
  await pkg(
    base,
    "lit-adapter",
    {
      "adapter.js": `export default { name: "lit", contract: 1, extensions: [".lit"], clientEntry: "c", serverEntry: "s", peers: [] };`,
    },
    { exports: { "./adapter": "./adapter.js" } },
  )
  expect((await loadAdapter(root, "lit", { from: "lit-adapter/adapter", base })).extensions).toEqual([".lit"])
  await expect(loadAdapter(root, "lit", { from: "lit-adapter/adapter" })).rejects.toThrow(
    `Cannot find the adapter "lit-adapter/adapter" from ${root}, which addAdapter registered for framework "lit"`,
  )
})

test("a framework no package and no module provides lists the names modules registered", async () => {
  const root = await app([], [])
  await expect(loadAdapter(root, "lit", { registered: ["dom", "wc"] })).rejects.toThrow(
    'Install it with: bun add @hamur/adapter-lit, or set framework to an adapter a module registered with addAdapter: "dom", "wc"',
  )
  await expect(loadAdapter(root, "react", { registered: ["dom"] })).rejects.toThrow(
    /bun add @hamur\/adapter-react; see /,
  )
})

test("the adapter package and label of a first-party, a package and a path adapter", () => {
  expect(adapterPackage("react")).toBe("@hamur/adapter-react")
  expect(adapterPackage("lit", "@x/hamur-lit/adapter")).toBe("@x/hamur-lit")
  expect(adapterPackage("lit", "hamur-lit")).toBe("hamur-lit")
  expect(adapterPackage("lit", "/app/lit/adapter.ts")).toBeUndefined()
  expect(adapterLabel("react")).toBe("@hamur/adapter-react")
  expect(adapterLabel("lit", "@x/hamur-lit/adapter")).toBe("@x/hamur-lit/adapter")
})

async function hooked(root: string, name: string, hooks: string, declared = name) {
  await pkg(
    root,
    `@hamur/adapter-${name}`,
    {
      "adapter.js": `export default { name: ${JSON.stringify(declared)}, contract: 1, extensions: [".x"], clientEntry: "c", serverEntry: "s", peers: ["not-installed"], hooks: ${hooks} };`,
    },
    { exports: { "./adapter": "./adapter.js" } },
  )
  return [`@hamur/adapter-${name}/adapter`, join(root, `node_modules/@hamur/adapter-${name}/adapter.js`)] as const
}

test("hooks that are not an object of hook functions, or that name config:resolved, fail the load before name and peers", async () => {
  const root = await app([], [])
  const [arraySpec, arrayFile] = await hooked(root, "hooks-array", "[]", "other")
  await expect(loadAdapter(root, "hooks-array")).rejects.toThrow(
    `${arraySpec} (${arrayFile}) hooks must be an object of hook functions (got array)`,
  )
  const [nullSpec, nullFile] = await hooked(root, "hooks-null", "null")
  await expect(loadAdapter(root, "hooks-null")).rejects.toThrow(
    `${nullSpec} (${nullFile}) hooks must be an object of hook functions (got null)`,
  )
  const [stringSpec, stringFile] = await hooked(root, "hooks-string", `{ "modules:done": () => {}, "dev:change": "x" }`)
  await expect(loadAdapter(root, "hooks-string")).rejects.toThrow(
    `${stringSpec} (${stringFile}) hooks "dev:change" must be a function or an array of functions (got string)`,
  )
  const [listSpec, listFile] = await hooked(root, "hooks-list", `{ "dev:change": [() => {}, 1] }`)
  await expect(loadAdapter(root, "hooks-list")).rejects.toThrow(
    `${listSpec} (${listFile}) hooks "dev:change" must be a function or an array of functions (got array)`,
  )
  const [configSpec, configFile] = await hooked(root, "hooks-config", `{ "config:resolved": () => {} }`)
  await expect(loadAdapter(root, "hooks-config")).rejects.toThrow(
    `${configSpec} (${configFile}) hooks "config:resolved" runs before the adapter loads; use "modules:done"`,
  )
})

test("an adapter with valid hooks loads, with its functions as written", async () => {
  const root = await app([], ["not-installed"])
  await hooked(root, "hooks-valid", `{ "modules:done": () => {}, "dev:change": [() => {}, () => {}] }`)
  const adapter = await loadAdapter(root, "hooks-valid")
  expect(typeof adapter.hooks?.["modules:done"]).toBe("function")
  expect(adapter.hooks?.["dev:change"]).toHaveLength(2)
})

async function library(root: string, name: string, extensions: string[], islandEntry = true) {
  await pkg(
    root,
    `@hamur/adapter-${name}`,
    {
      "adapter.js": `export default { name: ${JSON.stringify(name)}, contract: 1, extensions: ${JSON.stringify(extensions)}, clientEntry: "c", serverEntry: "s", peers: []${islandEntry ? ', islandEntry: "i"' : ""} };`,
    },
    { exports: { "./adapter": "./adapter.js" } },
  )
}

test("loadIslandLibraries loads each listed adapter in order", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-adapter-"))
  dirs.push(root)
  await library(root, "alpha", [".alpha"])
  await library(root, "beta", [".beta"])
  expect((await loadIslandLibraries(root, ["alpha", "beta"])).map((adapter) => adapter.name)).toEqual(["alpha", "beta"])
})

test("loadIslandLibraries names a library whose adapter is not installed", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-adapter-"))
  dirs.push(root)
  await expect(loadIslandLibraries(root, ["react"])).rejects.toThrow(
    "@hamur/adapter-react is not installed; experimental.islands.libraries lists react",
  )
})

test("loadIslandLibraries refuses angular before it loads the adapter", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-adapter-"))
  dirs.push(root)
  await expect(loadIslandLibraries(root, ["angular"])).rejects.toThrow(
    'experimental.islands.libraries lists angular: Angular islands need framework "angular"',
  )
})

test("loadIslandLibraries refuses two libraries that compile one extension, and one that renders no islands", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-adapter-"))
  dirs.push(root)
  await library(root, "react", [".tsx", ".jsx"])
  await library(root, "solid", [".tsx", ".jsx"])
  await library(root, "plain", [".plain"], false)
  await expect(loadIslandLibraries(root, ["react", "solid"])).rejects.toThrow(
    "experimental.islands.libraries lists react and solid, which both compile .tsx; an island file could be either",
  )
  await expect(loadIslandLibraries(root, ["plain"])).rejects.toThrow(
    "experimental.islands.libraries lists plain, whose adapter renders no islands",
  )
})

test("each load error carries its code", async () => {
  const codeOf = (run: Promise<unknown>) =>
    run.then(
      () => undefined,
      (error: { code?: string }) => error.code,
    )
  const root = await app([], [])
  expect(await codeOf(loadAdapter(root, "nothing"))).toBe("HAMUR_E1300")
  const add = (name: string, body: string) =>
    pkg(
      root,
      `@hamur/adapter-${name}`,
      { "adapter.js": `export default ${body};` },
      { exports: { "./adapter": "./adapter.js" } },
    )
  await add("nocontract", `{ name: "nocontract", extensions: [], peers: [] }`)
  expect(await codeOf(loadAdapter(root, "nocontract"))).toBe("HAMUR_E1301")
  await add("shapeless", `42`)
  expect(await codeOf(loadAdapter(root, "shapeless"))).toBe("HAMUR_E1302")
  await add("hooked", `{ name: "hooked", contract: 1, extensions: [], peers: [], hooks: [] }`)
  expect(await codeOf(loadAdapter(root, "hooked"))).toBe("HAMUR_E1302")
  await add("renamed", `{ name: "other", contract: 1, extensions: [], peers: [] }`)
  expect(await codeOf(loadAdapter(root, "renamed"))).toBe("HAMUR_E1303")
  await add("needy", `{ name: "needy", contract: 1, extensions: [], peers: ["not-installed-anywhere"] }`)
  expect(await codeOf(loadAdapter(root, "needy"))).toBe("HAMUR_E1304")
})

test("an island library the app cannot use, and two that compile one extension", async () => {
  const codeOf = (run: Promise<unknown>) =>
    run.then(
      () => undefined,
      (error: { code?: string }) => error.code,
    )
  const root = await app([], [])
  expect(await codeOf(loadIslandLibraries(root, ["angular"]))).toBe("HAMUR_E1305")
  expect(await codeOf(loadIslandLibraries(root, ["missing"]))).toBe("HAMUR_E1305")
  expect(await codeOf(loadIslandLibraries(root, ["fake"]))).toBe("HAMUR_E1305")
  for (const name of ["isle-a", "isle-b"])
    await pkg(
      root,
      `@hamur/adapter-${name}`,
      {
        "adapter.js": `export default { name: "${name}", contract: 1, extensions: [".isle"], clientEntry: "c", serverEntry: "s", peers: [], islandEntry: "i" };`,
      },
      { exports: { "./adapter": "./adapter.js" } },
    )
  expect(await codeOf(loadIslandLibraries(root, ["isle-a", "isle-b"]))).toBe("HAMUR_E1306")
})
