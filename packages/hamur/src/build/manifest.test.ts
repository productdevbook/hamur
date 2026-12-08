import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join, resolve } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { CLIENT_ENTRY_INPUT, noVirtualOutput } from "./manifest.ts"
import { createVfs, virtualKey } from "./vfs.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const files = {
  "app/plugins/theme.ts": `import "../assets/global.css"; export default () => {};`,
  "app/assets/global.css": `html{--global-mark:1}`,
  "app/assets/main.css": `h1{--main-mark:1}`,
  "app/assets/about.css": `.about-only{--about-mark:1}`,
  "app/layouts/default.ts": `import "../assets/main.css"; export default ({ children }: { children: string }) => children;`,
  "app/layouts/alt.ts": `export default ({ children }: { children: string }) => children;`,
  "app/pages/about.ts": `import "../assets/about.css"; export default () => "about";`,
  "app/pages/alt.ts": `export const meta = { layout: "alt" }; export default () => "alt";`,
}

async function build(extra: Record<string, string> = {}, minChunkSize = 0) {
  const app = await createApp(
    { ...files, ...extra },
    `export default { framework: "fake", build: { minChunkSize: ${minChunkSize} } };`,
  )
  apps.push(app)
  return { app, build: async () => buildClient(await createContext({ rootDir: app.root })) }
}

const MARKS = ["--global-mark", "--main-mark", "--about-mark"]

test.each([0, 16384])(
  "the global CSS is the app modules' bundle, and each layout and route links only its own chunk's CSS (minChunkSize %d)",
  async (minChunkSize) => {
    const { app, build: run } = await build({}, minChunkSize)
    const { manifest } = await run()
    const read = async (urls: string[]) => {
      expect(urls).toHaveLength(1)
      const text = await Bun.file(join(app.root, ".output/public", urls[0]!)).text()
      return MARKS.filter((mark) => text.includes(mark))
    }
    expect(manifest.css).toEqual(manifest.app!.css)
    expect(await read(manifest.css)).toEqual(["--global-mark"])
    expect(await read(manifest.layouts!.default!.css)).toEqual(["--main-mark"])
    expect(await read(manifest.routes.about!.css)).toEqual(["--about-mark"])
    expect(manifest.layouts!.alt!.css).toEqual([])
    expect(manifest.routes.alt!.css).toEqual([])
    expect(manifest.app!.js.length).toBeGreaterThan(0)
    expect(manifest.app!.js).not.toContain(manifest.entry)

    const output = await readdir(join(app.root, ".output/public/_hamur"))
    const listed = new Set(
      [
        ...manifest.css,
        ...Object.values(manifest.layouts!).flatMap((layout) => layout.css),
        ...Object.values(manifest.routes).flatMap((route) => route.css),
      ].map((url) => url.split("/").at(-1)),
    )
    expect(output.filter((file) => file.endsWith(".css")).filter((file) => !listed.has(file))).toEqual([])

    expect(manifest.importMap!["#hamur-css/app"]).toBe(manifest.css[0]!)
    expect(manifest.importMap!["#hamur-css/layout/default"]).toBe(manifest.layouts!.default!.css[0]!)
    expect(manifest.importMap!["#hamur-css/route/about"]).toBe(manifest.routes.about!.css[0]!)
    expect(
      Object.keys(manifest.importMap!)
        .filter((key) => key.startsWith("#hamur-css/"))
        .sort(),
    ).toEqual(["#hamur-css/app", "#hamur-css/layout/default", "#hamur-css/route/about"])
  },
)

test("a pending component's chunk and CSS are listed under each route it covers", async () => {
  const { app, build: run } = await build({
    "app/assets/pending.css": `.pending-only{--pending-mark:1}`,
    "app/pages/dash.ts": `export default ({ children }: { children: string }) => children;`,
    "app/pages/dash/_pending.ts": `import "../../assets/pending.css"; export default () => "loading";`,
    "app/pages/dash/a.ts": `export default () => "a";`,
  })
  const { manifest } = await run()
  expect(Object.keys(manifest.pending ?? {})).toEqual(["dash-a"])
  const assets = manifest.pending!["dash-a"]!
  expect(assets.js.length).toBeGreaterThan(0)
  expect(assets.js).not.toEqual(manifest.routes["dash-a"]!.js)
  expect(await Bun.file(join(app.root, ".output/public", assets.css[0]!)).text()).toContain("--pending-mark")
  expect(manifest.importMap!["#hamur-css/pending/dash-a"]).toBe(assets.css[0]!)
})

test.each([0, 16384])(
  "the manifest lists the chunk of each client plugin and of each shared loader the browser awaits (minChunkSize %d)",
  async (minChunkSize) => {
    const { build: run } = await build(
      {
        "app/plugins/analytics.client.ts": `export default () => { (globalThis as any).analytics = "client"; };`,
        "app/plugins/seed.server.ts": `export default () => { (globalThis as any).seed = "server"; };`,
        "app/pages/post.ts": `export default () => "post";`,
        "app/pages/post.load.ts": `export const load = () => ({ title: "post" }); export const head = () => ({ title: "post" });`,
        "app/layouts/wide.ts": `export default ({ children }: { children: string }) => children;`,
        "app/layouts/wide.load.ts": `export const load = () => ({ wide: true });`,
      },
      minChunkSize,
    )
    const { manifest } = await run()
    expect(manifest.plugins!.js.length).toBeGreaterThan(0)
    expect(manifest.plugins!.js).not.toContain(manifest.entry)
    expect(manifest.plugins!.css).toEqual([])
    expect(manifest.loaders!.post!.js.length).toBeGreaterThan(0)
    expect(manifest.loaders!["layout:wide"]!.js.length).toBeGreaterThan(0)
    expect(Object.keys(manifest.loaders!).sort()).toEqual(["layout:wide", "post"])
    expect(manifest.loaders!.post!.js).not.toEqual(manifest.routes.post!.js)
  },
)

test.each([0, 16384])(
  "CSS that the client entry reaches through static imports fails the build (minChunkSize %d)",
  async (minChunkSize) => {
    const { build: run } = await build(
      {
        "node_modules/@hamur/adapter-fake/client.js": `import "./runtime.js"; export const hydrate = () => {}; export const mount = () => {}; export const update = () => {};`,
        "node_modules/@hamur/adapter-fake/runtime.js": `import "./runtime.css"; export const x = 1;`,
        "node_modules/@hamur/adapter-fake/runtime.css": `.runtime{color:red}`,
      },
      minChunkSize,
    )
    await expect(run()).rejects.toThrow(
      "The client entry imports node_modules/@hamur/adapter-fake/runtime.css through node_modules/@hamur/adapter-fake/runtime.js; import CSS from a plugin, layout or page.",
    )
  },
)

test("a client build with no output for a virtual entry names the key it looked up and each entry point Bun reported", () => {
  const root = resolve("/no-output-app")
  const vfs = createVfs({ buildDir: join(root, ".hamur"), rootDir: root })
  vfs.set("#hamur/client-entry", "export {};")
  const path = vfs.path("#hamur/client-entry", "client")
  const elsewhere = resolve("/elsewhere/client-entry.ts")
  const metafile = {
    inputs: {},
    outputs: {
      "./a.js": { bytes: 1, inputs: {}, imports: [], exports: [], entryPoint: elsewhere },
      "./b.js": { bytes: 1, inputs: {}, imports: [], exports: [], entryPoint: "hamur-virtual:#hamur/route-chunks" },
      "./c.js": { bytes: 1, inputs: {}, imports: [], exports: [] },
    },
  } as unknown as Bun.BuildMetafile
  const message = noVirtualOutput(metafile, CLIENT_ENTRY_INPUT)
  expect(message).toStartWith(
    "The client build produced no output for #hamur/client-entry: no output has the entry point hamur-virtual:#hamur/client-entry, whose path has the key ",
  )
  expect(message).toContain(virtualKey(path))
  expect(message).toEndWith(
    `; Bun reported the entry points ${elsewhere} (key ${virtualKey(elsewhere)}), hamur-virtual:#hamur/route-chunks.`,
  )
})
