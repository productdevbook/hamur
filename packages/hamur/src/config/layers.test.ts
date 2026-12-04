import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { loadConfig } from "./load.ts"

const roots: string[] = []

afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function files(entries: Record<string, string>): Promise<string> {
  const root = await realpath(await mkdtemp(join(tmpdir(), "hamur-layers-")))
  roots.push(root)
  for (const [file, content] of Object.entries(entries)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await Bun.write(join(root, file), content)
  }
  return root
}

const appWith = (extendsList: string) =>
  files({ "hamur.config.ts": 'export default { framework: "x", extends: ' + extendsList + " };" })

test("configs merge app over layers and earlier layers over later ones; nested extends follow their layer", async () => {
  const dir = await files({
    "app/hamur.config.ts": `export default { framework: "x", extends: ["../one", "two-layer"], runtimeConfig: { public: { a: "app" } } };`,
    "one/hamur.config.ts": `import m1 from "./m1.ts";
export default { extends: ["../three"], runtimeConfig: { public: { a: "one", b: "one" } }, srcDir: "src", modules: [m1] };`,
    "one/m1.ts": `export default { meta: { name: "m1" }, setup() {} };`,
    "three/m3.ts": `export default { meta: { name: "m3" }, setup() {} };`,
    "app/node_modules/two-layer/package.json": `{ "name": "two-layer" }`,
    "app/node_modules/two-layer/hamur.config.ts": `export default { runtimeConfig: { public: { b: "two", c: "two", d: "two" } } };`,
    "three/hamur.config.ts": `import m3 from "./m3.ts";
export default { runtimeConfig: { public: { c: "three", e: "three" } }, modules: [[m3, { x: 1 }]] };`,
  })
  const config = await loadConfig({ rootDir: join(dir, "app") })
  expect(config.runtimeConfig.public).toEqual({ a: "app", b: "one", c: "three", d: "two", e: "three" })
  expect(config.layers.map((layer) => layer.rootDir)).toEqual([
    join(dir, "one"),
    join(dir, "three"),
    join(dir, "app/node_modules/two-layer"),
  ])
  expect(config.layers[0]!.srcDir).toBe(join(dir, "one/src"))
  expect(config.layers[0]!.serverDir).toBe(join(dir, "one/server"))
  expect(config.srcDir).toBe(join(dir, "app/app"))
  expect(config.modules).toEqual([
    [{ meta: { name: "m3" }, setup: expect.any(Function) }, { x: 1 }],
    { meta: { name: "m1" }, setup: expect.any(Function) },
  ])
})

test("a missing layer is an error naming it", async () => {
  const dir = await files({ "hamur.config.ts": `export default { framework: "x", extends: ["no-such-layer"] };` })
  expect(loadConfig({ rootDir: dir })).rejects.toThrow('Cannot find the layer "no-such-layer"')
})

test("a layer listed twice or extending the app is loaded once", async () => {
  const dir = await files({
    "app/hamur.config.ts": `export default { framework: "x", extends: ["../base", "../base"] };`,
    "base/hamur.config.ts": `export default { extends: ["../app"] };`,
  })
  expect((await loadConfig({ rootDir: join(dir, "app") })).layers.map((layer) => layer.rootDir)).toEqual([
    join(dir, "base"),
  ])
})

test("a github: entry fails at load with its message and makes no request", async () => {
  const fetched = spyOn(globalThis, "fetch")
  try {
    const dir = await appWith('["./base", "github:acme/base#v2"]')
    await mkdir(join(dir, "base"))
    await expect(loadConfig({ rootDir: dir })).rejects.toThrow(
      'HAMUR_E0221 extends[1] "github:acme/base#v2" is a remote layer, which was removed; add it as a dependency (bun add github:acme/base#v2) and extend its package name',
    )
    expect(fetched).not.toHaveBeenCalled()
  } finally {
    fetched.mockRestore()
  }
})

test("gh:, gitlab: and https: entries fail the same way, an https: one shown without its query or credentials", async () => {
  const fetched = spyOn(globalThis, "fetch")
  try {
    for (const [entry, shown] of [
      ["gh:acme/base", "gh:acme/base"],
      ["gitlab:acme/ui/layers/theme", "gitlab:acme/ui/layers/theme"],
      ["https://user:pass@example.com/layer.tar.gz?token=secret", "https://example.com/layer.tar.gz"],
    ]) {
      const dir = await appWith(JSON.stringify([entry]))
      const error = await loadConfig({ rootDir: dir }).catch((thrown: unknown) => thrown)
      expect(String(error)).toContain(
        `extends[0] "${shown}" is a remote layer, which was removed; add it as a dependency (bun add ${shown})`,
      )
      expect(String(error)).not.toContain("secret")
      expect(String(error)).not.toContain("pass")
    }
    expect(fetched).not.toHaveBeenCalled()
  } finally {
    fetched.mockRestore()
  }
})

test("a tuple entry fails at load with its message and makes no request", async () => {
  const fetched = spyOn(globalThis, "fetch")
  try {
    const dir = await files({
      "app/hamur.config.ts":
        'export default { framework: "x", extends: ["../one", ["github:acme/base", { auth: "t", install: true }]] };',
      "one/hamur.config.ts": "export default {};",
    })
    await expect(loadConfig({ rootDir: join(dir, "app") })).rejects.toThrow(
      "HAMUR_E0222 extends[1] takes a path or a package name; [entry, options] was removed",
    )
    expect(fetched).not.toHaveBeenCalled()
  } finally {
    fetched.mockRestore()
  }
})

test("an entry that is neither a string nor an array fails, and so does a remote entry in a layer's own extends", async () => {
  await expect(loadConfig({ rootDir: await appWith("[42]") })).rejects.toThrow(
    "HAMUR_E0222 extends[0] takes a path or a package name",
  )
  const dir = await files({
    "app/hamur.config.ts": 'export default { framework: "x", extends: ["../base"] };',
    "base/hamur.config.ts": 'export default { extends: ["github:acme/theme"] };',
  })
  await expect(loadConfig({ rootDir: join(dir, "app") })).rejects.toThrow(
    'extends[0] "github:acme/theme" is a remote layer, which was removed',
  )
})

test("a package installed from git is named in extends by its package name, and its layer is named by its config or its folder", async () => {
  const dir = await files({
    "app/package.json": '{ "devDependencies": { "@acme/base": "github:acme/base#v2" } }',
    "app/hamur.config.ts": 'export default { framework: "x", extends: ["@acme/base"] };',
    "app/node_modules/@acme/base/package.json": '{ "name": "@acme/base" }',
    "app/node_modules/@acme/base/hamur.config.ts":
      'export default { runtimeConfig: { public: { from: "installed" } } };',
    "app/node_modules/@acme/base/app/pages/installed.tsx": "export default function Installed() { return null; }",
  })
  const config = await loadConfig({ rootDir: join(dir, "app") })
  expect(config.extends).toEqual(["@acme/base"])
  expect(config.layers.map((layer) => [layer.name, layer.rootDir])).toEqual([
    [undefined, join(dir, "app/node_modules/@acme/base")],
  ])
  expect(config.runtimeConfig.public).toEqual({ from: "installed" })
})

test("css and plugins in the config, the app's or a layer's, each fail the load with their message", async () => {
  const css = 'css was removed; import the stylesheet in app/app.<ext> (import "modern-normalize")'
  const plugins =
    'plugins was removed; put the plugin in app/plugins/ or re-export it there (export { default } from "@acme/analytics/plugin")'
  const app = await files({
    "hamur.config.ts": `export default { framework: "x", css: ["modern-normalize"] };`,
  })
  await expect(loadConfig({ rootDir: app })).rejects.toThrow(css)
  const listed = await files({
    "hamur.config.ts": `export default { framework: "x", plugins: ["@acme/analytics/plugin"] };`,
  })
  await expect(loadConfig({ rootDir: listed })).rejects.toThrow(plugins)
  const layered = await files({
    "app/hamur.config.ts": `export default { framework: "x", extends: ["../base"] };`,
    "base/hamur.config.ts": `export default { css: ["./base.css"], plugins: ["./base.ts"] };`,
  })
  await expect(loadConfig({ rootDir: join(layered, "app") })).rejects.toThrow(css)
  await expect(loadConfig({ rootDir: join(layered, "app") })).rejects.toThrow(plugins)
})

test("alias in the config, the app's or a layer's, fails the load with its message", async () => {
  const message = 'alias was removed; add the entries to "imports" in package.json ("#name/*": "./path/*")'
  const app = await files({
    "hamur.config.ts": `export default { framework: "x", alias: { "@components": "./app/components" } };`,
  })
  await expect(loadConfig({ rootDir: app })).rejects.toThrow(message)
  const layered = await files({
    "app/hamur.config.ts": `export default { framework: "x", extends: ["../base"] };`,
    "base/hamur.config.ts": `export default { alias: { "#x": "./x" } };`,
  })
  await expect(loadConfig({ rootDir: join(layered, "app") })).rejects.toThrow(message)
})
