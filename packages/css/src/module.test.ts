import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import type { OnLoadCallback, PluginBuilder } from "bun"
import { createApp, type FakeApp } from "../../../tests/utils/app.ts"
import { linkFixtureDeps } from "../../../tests/utils/vite-compat.ts"
import { buildClient } from "../../hamur/src/build/client.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { buildServer } from "../../hamur/src/build/server.ts"
import { adapterContext } from "../../hamur/src/build/shared.ts"
import module from "./index.ts"
import { createLess, MISSING_LESS } from "./less.ts"
import { cssPath, cssPlugin, stylePath } from "./module.ts"
import { createSass, importFromRoot, MISSING_SASS } from "./sass.ts"
import { createStylus, MISSING_STYLUS } from "./stylus.ts"
import { diagnostic } from "hamur/kit"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const MODULE = join(import.meta.dir, "index.ts")
const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const PAGE = {
  "app/pages/index.ts": `import "../main.scss";\nexport default () => "home";`,
  "app/main.scss": "$c: red; h1 { color: $c }",
}

async function context(files: Record<string, string>, options: Record<string, unknown> = {}, sass = false) {
  const app = await createApp(
    files,
    `import css from ${JSON.stringify(MODULE)};\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [css(${JSON.stringify(options)})] }));`,
  )
  apps.push(app)
  if (sass) await linkFixtureDeps(app.root, "css-sass")
  return { app, hamur: await createContext({ rootDir: app.root }) }
}

const texts = async (dir: string, extension: RegExp) =>
  (
    await Promise.all(
      (await readdir(dir, { recursive: true }))
        .filter((file) => extension.test(file))
        .map((file) => Bun.file(join(dir, file)).text()),
    )
  ).join("\n")

test("the module is named css", () => {
  expect(module.meta).toEqual({ name: "css" })
})

test.each([
  ["/app/main.scss", "/app/main.scss.css"],
  ["/app/indented.sass", "/app/indented.sass.css"],
  ["/app/card.module.scss", "/app/card.module.scss.module.css"],
  ["/app/card.module.sass", "/app/card.module.sass.module.css"],
  ["/app/a.less", "/app/a.less.css"],
  ["/app/b.styl", "/app/b.styl.css"],
  ["/app/card.module.less", "/app/card.module.less.module.css"],
  ["/app/tile.module.styl", "/app/tile.module.styl.module.css"],
] as const)(
  "in dev the client resolves %s to %s, a path Bun links as CSS, and loads the real file back",
  (file, mapped) => {
    expect(cssPath(file)).toBe(mapped)
    expect(stylePath(mapped)).toBe(file)
  },
)

/** What the plugin's `onLoad` throws for `path`, in a dev client build. */
async function loadError(root: string, path: string, load: Parameters<typeof createSass>[0]["load"]): Promise<string> {
  const setup = { rootDir: root, options: {}, load }
  let onLoad: OnLoadCallback | undefined
  const build = {
    config: { define: {} },
    onResolve: () => undefined,
    onLoad: (_: unknown, callback: OnLoadCallback) => void (onLoad = callback),
  }
  await cssPlugin(
    { sass: createSass(setup), less: createLess(setup), stylus: createStylus(setup) },
    { rootDir: root, dev: true },
  ).setup(build as unknown as PluginBuilder)
  try {
    await onLoad!({
      path,
      namespace: "file",
      loader: "css",
      defer: async () => {},
    } as unknown as Parameters<OnLoadCallback>[0])
  } catch (error) {
    return (error as Error).message
  }
  throw new Error(`${path} loaded`)
}

test("a dev-resolved .scss.css path names the real file in its errors, as the production build does", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-css-"))
  try {
    for (const [file, text] of Object.entries({
      "app/main.scss": `@use "styles/broken";\nh1 { color: $nope }\n`,
      "app/styles/_broken.scss": ".a {\n  color: $nope;\n}\n",
      "app/plain.scss": "h1 { color: $nope }\n",
    })) {
      await mkdir(dirname(join(root, file)), { recursive: true })
      await writeFile(join(root, file), text)
    }
    const missing = async () => undefined
    expect(await loadError(root, join(root, "app/main.scss.css"), missing)).toBe(
      `app/main.scss: ${diagnostic({ code: "HAMUR_E5409", message: MISSING_SASS }, {})}`,
    )
    const fixture = join(import.meta.dir, "../../../tests/fixtures/css-sass")
    const sass = (name: string) => importFromRoot(name, fixture)
    for (const file of ["app/main.scss", "app/plain.scss"]) {
      const real = await loadError(root, join(root, file), sass)
      expect(await loadError(root, join(root, cssPath(file)), sass)).toBe(real)
      expect(real).toStartWith(file === "app/main.scss" ? "app/styles/_broken.scss:2:10: " : "app/plain.scss:1:13: ")
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("a dev-resolved .less.css and .styl.css path names the real file when its compiler is missing", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-css-"))
  try {
    await mkdir(join(root, "app"), { recursive: true })
    await writeFile(join(root, "app/a.less"), "h1 { color: red }\n")
    await writeFile(join(root, "app/b.styl"), "h1\n  color red\n")
    const missing = async () => undefined
    expect(await loadError(root, join(root, "app/a.less.css"), missing)).toBe(
      `app/a.less: ${diagnostic({ code: "HAMUR_E5409", message: MISSING_LESS }, {})}`,
    )
    expect(await loadError(root, join(root, "app/b.styl.css"), missing)).toBe(
      `app/b.styl: ${diagnostic({ code: "HAMUR_E5409", message: MISSING_STYLUS }, {})}`,
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
  expect(MISSING_LESS).toBe('@hamur/css needs "less" installed in the app')
  expect(MISSING_STYLUS).toBe('@hamur/css needs "stylus" installed in the app')
})

test.each([
  [{ css: {} }, "css.css is not a compiler; use sass, less, stylus or postcss"],
  [{ sass: { additionalData: 1 } }, "css.sass.additionalData must be a string or a function (got 1)"],
  [{ sass: { loadPaths: "styles" } }, 'css.sass.loadPaths must be an array of strings (got "styles")'],
  [{ postcss: "yes" }, 'css.postcss must be a boolean or { config?, plugins? } (got "yes")'],
] as const)("css(%j) is a load error", async (options, message) => {
  await expect(context(PAGE, options)).rejects.toThrow(message)
})

test("setup loads no compiler: an app without one builds until it imports a Sass file, which fails the client build at that file", async () => {
  const { hamur: plain } = await context({ "app/pages/index.ts": `export default () => "home";` })
  await buildClient(plain)
  const { hamur } = await context(PAGE)
  await expect(buildClient(hamur)).rejects.toThrow(
    `The client build failed:\napp/main.scss: ${diagnostic({ code: "HAMUR_E5409", message: MISSING_SASS }, {})}`,
  )
})

test("an imported .scss file is CSS in the client build and an empty module in the server build", async () => {
  const { app, hamur } = await context(PAGE, {}, true)
  await buildClient(hamur)
  await buildServer(hamur)
  expect(await texts(join(app.root, ".output/public/_hamur"), /\.css$/)).toContain("h1{color:red}")
  expect(await texts(join(app.root, ".output/server"), /\.mjs$/)).not.toMatch(/h1\s*\{\s*color/)
})

test("the adapters get preprocessStyle, which compiles a scss block relative to its component and names the files it read", async () => {
  const { app, hamur } = await context(
    { "app/pages/index.ts": `export default () => "home";`, "app/_tone.scss": "$tone: teal;\n" },
    {},
    true,
  )
  const preprocess = adapterContext(hamur, "client").preprocessStyle!
  const result = await preprocess({
    lang: "scss",
    code: `@use "tone";\n.a { color: tone.$tone }`,
    file: join(app.root, "app/Card.vue"),
  })
  expect(result.code.replace(/\s+/g, "")).toBe(".a{color:teal;}")
  expect(result.dependencies).toEqual([join(app.root, "app/_tone.scss")])
  await expect(preprocess({ lang: "less", code: "", file: join(app.root, "app/Card.vue") })).rejects.toThrow(
    MISSING_LESS,
  )
  await expect(preprocess({ lang: "styl", code: "", file: join(app.root, "app/Card.vue") })).rejects.toThrow(
    MISSING_STYLUS,
  )
  await expect(preprocess({ lang: "foo", code: "", file: join(app.root, "app/Card.vue") })).rejects.toThrow(
    '@hamur/css compiles scss, sass, less, styl and stylus style blocks (got lang "foo")',
  )
  await expect(preprocess({ lang: "foo", code: "", file: join(app.root, "app/Card.vue") })).rejects.toMatchObject({
    code: "HAMUR_E5413",
  })
})
