import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { contentType } from "../shared/static.ts"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { addTransform, defineModule, type TransformOptions } from "../kit/index.ts"
import { build as buildOutput } from "./build.ts"
import { loaderGuard, oneTypeStep } from "./assets.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { buildServer } from "./server.ts"
import { runChain } from "./transform-chain.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const bytes = (size: number, fill: number) => new Uint8Array(size).fill(fill)

async function build(assetsInlineLimit?: number, extra: Record<string, string> = {}) {
  const app = await createApp({
    "app/pages/index.ts": `import "../main.css";\nexport default () => "home";`,
    "app/main.css": `@font-face{font-family:f;src:url(./font.woff2) format("woff2")}\n.a{background:url(./big.png)}\n.b{background:url(./small.png)}\n.c{background:url(data:image/gif;base64,R0lGODlhAQABAAAAACw=)}\n.d{background:url(#frag)}`,
    ...extra,
  })
  apps.push(app)
  await Bun.write(join(app.root, "app/font.woff2"), bytes(20_000, 1))
  await Bun.write(join(app.root, "app/big.png"), bytes(5_000, 2))
  await Bun.write(join(app.root, "app/small.png"), bytes(3_172, 3))
  const hamur = await createContext({
    rootDir: app.root,
    ...(assetsInlineLimit === undefined ? {} : { overrides: { build: { assetsInlineLimit } } }),
  })
  await buildClient(hamur)
  const dir = join(app.root, ".output/public/_hamur")
  const files = await readdir(dir)
  const css = (
    await Promise.all(files.filter((file) => file.endsWith(".css")).map((file) => Bun.file(join(dir, file)).text()))
  ).join("\n")
  return { files, css }
}

const urlOf = (css: string, name: string) =>
  css.match(new RegExp(`url\\("?(/_hamur/${name}-[a-z0-9]+\\.[a-z0-9]+)"?\\)`))?.[1]
const inlined = (css: string, type: string) =>
  css.includes(`url("data:${type};base64,`) || css.includes(`url(data:${type};base64,`)

test("by default a CSS url() file over 4096 bytes is a hashed file and a smaller one stays a data: URI", async () => {
  const { files, css } = await build()
  const font = urlOf(css, "font")
  const big = urlOf(css, "big")
  expect(font).toMatch(/^\/_hamur\/font-[a-z0-9]+\.woff2$/)
  expect(big).toMatch(/^\/_hamur\/big-[a-z0-9]+\.png$/)
  expect(files).toContain(font!.slice("/_hamur/".length))
  expect(files).toContain(big!.slice("/_hamur/".length))
  expect(urlOf(css, "small")).toBeUndefined()
  expect(files.filter((file) => file.startsWith("small-"))).toEqual([])
  expect(inlined(css, "image/png")).toBe(true)
  expect(css).toContain("data:image/gif;base64,R0lGODlhAQABAAAAACw=")
  expect(css).toContain("#frag")
})

test("assetsInlineLimit 0 emits every file", async () => {
  const { files, css } = await build(0)
  const small = urlOf(css, "small")
  expect(small).toMatch(/^\/_hamur\/small-[a-z0-9]+\.png$/)
  expect(files).toContain(small!.slice("/_hamur/".length))
  expect(urlOf(css, "big")).toBeDefined()
  expect(css).not.toContain("data:image/png")
})

test("assetsInlineLimit 8192 inlines the 5000 byte file and still emits the font", async () => {
  const { files, css } = await build(8192)
  expect(urlOf(css, "big")).toBeUndefined()
  expect(urlOf(css, "small")).toBeUndefined()
  expect(files.filter((file) => /^(big|small)-/.test(file))).toEqual([])
  expect(urlOf(css, "font")).toMatch(/^\/_hamur\/font-[a-z0-9]+\.woff2$/)
})

test("a file imported from a script and from CSS is one file", async () => {
  const { files, css } = await build(undefined, {
    "app/pages/other.ts": `import big from "../big.png";\nexport default () => big;`,
  })
  expect(files.filter((file) => file.startsWith("big-"))).toEqual([urlOf(css, "big")!.slice("/_hamur/".length)])
})

test("the URL follows app.baseURL and app.buildAssetsDir", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import "../main.css";\nexport default () => "home";`,
    "app/main.css": `.a{background:url(./big.png)}`,
  })
  apps.push(app)
  await Bun.write(join(app.root, "app/big.png"), bytes(5_000, 2))
  const hamur = await createContext({
    rootDir: app.root,
    overrides: { app: { baseURL: "/docs/", buildAssetsDir: "/static/" } },
  })
  await buildClient(hamur)
  const dir = join(app.root, ".output/public/static")
  const css = (
    await Promise.all(
      (await readdir(dir)).filter((file) => file.endsWith(".css")).map((file) => Bun.file(join(dir, file)).text()),
    )
  ).join("\n")
  expect(css).toMatch(/url\("?\/docs\/static\/big-[a-z0-9]+\.png"?\)/)
})

test("a CSS url() without ./ names a file next to the stylesheet, also in a package", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import "katex-like/dist/style.css";\nimport "../main.css";\nexport default () => "home";`,
    "app/main.css": `.a{background:url(images/big.png)}\n.b{background:url(images/small.png)}`,
    "node_modules/katex-like/package.json": JSON.stringify({ name: "katex-like", version: "1.0.0" }),
    "node_modules/katex-like/dist/style.css": `@font-face{font-family:k;src:url(fonts/K-Regular.woff2) format("woff2"),url(fonts/K-Regular.woff) format("woff")}`,
  })
  apps.push(app)
  await Bun.write(join(app.root, "node_modules/katex-like/dist/fonts/K-Regular.woff2"), bytes(20_000, 1))
  await Bun.write(join(app.root, "node_modules/katex-like/dist/fonts/K-Regular.woff"), bytes(2_000, 4))
  await Bun.write(join(app.root, "app/images/big.png"), bytes(5_000, 2))
  await Bun.write(join(app.root, "app/images/small.png"), bytes(3_172, 3))
  const hamur = await createContext({ rootDir: app.root })
  await buildClient(hamur)
  const dir = join(app.root, ".output/public/_hamur")
  const files = await readdir(dir)
  const css = (
    await Promise.all(files.filter((file) => file.endsWith(".css")).map((file) => Bun.file(join(dir, file)).text()))
  ).join("\n")
  for (const name of ["K-Regular", "big"]) {
    const url = urlOf(css, name)
    expect(url).toMatch(new RegExp(`^/_hamur/${name}-[a-z0-9]+\\.[a-z0-9]+$`))
    expect(files).toContain(url!.slice("/_hamur/".length))
  }
  expect(files.filter((file) => file.endsWith(".woff"))).toEqual([])
  expect(inlined(css, "image/png")).toBe(true)
  expect(files.filter((file) => file.startsWith("small-"))).toEqual([])
})

test("a CSS url() through package.json imports still resolves and is a hashed file over the limit", async () => {
  const app = await createApp({
    "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#img/*": "./app/images/*" } }),
    "app/pages/index.ts": `import "../main.css";\nexport default () => "home";`,
    "app/main.css": `.a{background:url(#img/big.png)}`,
  })
  apps.push(app)
  await Bun.write(join(app.root, "app/images/big.png"), bytes(5_000, 2))
  const hamur = await createContext({ rootDir: app.root })
  await buildClient(hamur)
  const dir = join(app.root, ".output/public/_hamur")
  const css = (
    await Promise.all(
      (await readdir(dir)).filter((file) => file.endsWith(".css")).map((file) => Bun.file(join(dir, file)).text()),
    )
  ).join("\n")
  expect(urlOf(css, "big")).toMatch(/^\/_hamur\/big-[a-z0-9]+\.png$/)
})

async function clientCss(root: string): Promise<{ css: string; files: string[] }> {
  const dir = join(root, ".output/public/_hamur")
  const files = await readdir(dir)
  const css = (
    await Promise.all(files.filter((file) => file.endsWith(".css")).map((file) => Bun.file(join(dir, file)).text()))
  ).join("\n")
  return { css, files }
}

test("a CSS url(/…) that names a file of public/ stays its URL, is not hashed, and the file is served", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `import "../main.css";\nexport default () => "home";`,
      "app/main.css": `@font-face{font-family:f;src:url(/fonts/a.woff2) format("woff2")}`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node" }));`,
  )
  apps.push(app)
  await Bun.write(join(app.root, "public/fonts/a.woff2"), bytes(20_000, 1))
  const hamur = await createContext({ rootDir: app.root })
  await buildOutput(hamur)
  const { css, files } = await clientCss(app.root)
  expect(css).toMatch(/url\("?\/fonts\/a\.woff2"?\)/)
  expect(files.filter((file) => file.endsWith(".woff2"))).toEqual([])
  const served = await serveOutput(app.root, "node")
  try {
    expect((await fetch(`${served.origin}/fonts/a.woff2`)).status).toBe(200)
  } finally {
    await served.stop()
  }
})

test("a CSS url(/…) takes app.baseURL, and a publicAssets entry at its baseURL counts as public", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `import "../main.css";\nexport default () => "home";`,
      "app/main.css": `.a{background:url(/x.png)}\n.b{background:url(/ext/y.png)}`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", publicAssets: [{ dir: "extra", baseURL: "/ext/" }] }));`,
  )
  apps.push(app)
  await Bun.write(join(app.root, "public/x.png"), bytes(5_000, 2))
  await Bun.write(join(app.root, "extra/y.png"), bytes(5_000, 3))
  const hamur = await createContext({ rootDir: app.root, overrides: { app: { baseURL: "/docs/" } } })
  await buildClient(hamur)
  const { css, files } = await clientCss(app.root)
  expect(css).toMatch(/url\("?\/docs\/x\.png"?\)/)
  expect(css).toMatch(/url\("?\/docs\/ext\/y\.png"?\)/)
  expect(files.filter((file) => file.endsWith(".png"))).toEqual([])
})

test("a CSS url(/…) that names no file of public/ fails the build and says where to put the file", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import "./styles/root.css";\nexport default () => "home";`,
    "app/pages/styles/root.css": `@font-face{font-family:f;src:url(/fonts/x.woff2)}`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await expect(buildClient(hamur)).rejects.toThrow(
    "app/pages/styles/root.css: HAMUR_E1349 url(/fonts/x.woff2) names no file of public/; put the file at public/fonts/x.woff2, or write a path relative to the stylesheet",
  )
})

test("a url() that does not resolve is left to Bun, which fails the build", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import "../main.css";\nexport default () => "home";`,
    "app/main.css": `.e{background:url(./missing.png)}`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await expect(buildClient(hamur)).rejects.toThrow(/Could not resolve: "\.\/missing\.png"/)
})

const SVG = `<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>`

async function buildAll(files: Record<string, string>, options?: string) {
  const app = await createApp(
    {
      "app/a.svg": SVG,
      "app/b.svg": `${SVG}<!--b-->`,
      "app/c.svg": `${SVG}<!--c-->`,
      ...files,
    },
    ...(options
      ? [`import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => (${options}));`]
      : []),
  )
  apps.push(app)
  if (options) await linkPackages(app.root)
  const hamur = await createContext({ rootDir: app.root })
  await buildOutput(hamur)
  const texts = async (dir: string, extension: RegExp) =>
    (
      await Promise.all(
        (await readdir(dir, { recursive: true }))
          .filter((file) => extension.test(file))
          .map((file) => Bun.file(join(dir, file)).text()),
      )
    ).join("\n")
  return {
    client: await texts(join(app.root, ".output/public/_hamur"), /\.js$/),
    server: await texts(join(app.root, ".output/server"), /\.mjs$/),
  }
}

test("an import with type text is the file's text in the client and server bundles; a plain import and type file stay URLs", async () => {
  const { client, server } = await buildAll({
    "app/pages/index.ts": `import raw from "../a.svg" with { type: "text" };\nimport url from "../b.svg";\nimport file from "../c.svg" with { type: "file" };\nexport default () => [raw, url, file].join("|");`,
  })
  for (const bundle of [client, server]) {
    expect(bundle).toContain("<circle r=")
    expect(bundle).toMatch(/\/_hamur\/b-[a-z0-9]+\.svg/)
    expect(bundle).toMatch(/\/_hamur\/c-[a-z0-9]+\.svg/)
    expect(bundle).not.toMatch(/\/_hamur\/a-[a-z0-9]+\.svg/)
  }
})

test("a dynamic import with type text is Bun's too", async () => {
  const { client } = await buildAll({
    "app/pages/index.ts": `export default async () => (await import("../b.svg", { with: { type: "text" } })).default;`,
  })
  expect(client).toContain("<circle r=")
  expect(client).not.toMatch(/\/_hamur\/b-[a-z0-9]+\.svg/)
})

test("a file imported with type text and as a URL is both, from two importers and from one", async () => {
  const apps: Record<string, string>[] = [
    {
      "app/pages/index.ts": `import raw from "../a.svg" with { type: "text" };\nexport default () => raw;`,
      "app/pages/about.ts": `import url from "../a.svg" with { type: "file" };\nexport default () => url;`,
    },
    {
      "app/pages/index.ts": `import raw from "../a.svg" with { type: "text" };\nimport url from "../a.svg";\nexport default () => raw + url;`,
    },
  ]
  for (const files of apps) {
    const { client, server } = await buildAll(files)
    for (const bundle of [client, server]) {
      expect(bundle).toContain("<circle r=")
      expect(bundle).toMatch(/\/_hamur\/a-[a-z0-9]+\.svg/)
    }
  }
}, 30_000)

test("a file imported with type text and type toml is both in a build", async () => {
  const { client } = await buildAll({
    "app/settings.data": 'name = "marked"\n',
    "app/pages/index.ts": `import raw from "../settings.data" with { type: "text" };\nexport default () => raw;`,
    "app/pages/about.ts": `import settings from "../settings.data" with { type: "toml" };\nexport default () => settings.name;`,
  })
  expect(client).toMatch(/name = \\?"marked/)
  expect(client.replace(/name = \\?"marked/g, "")).toContain("marked")
})

// oven-sh/bun#51234
test("in hamur dev a second type of a file fails with both named, and passes once the first importer is saved without it", async () => {
  const text = `import raw from "../settings.data" with { type: "text" };\nexport default () => raw;\n`
  const toml = `const title = "x";\nconst load = () => import("../settings.data", { with: { type: "toml" } });\nexport default load;\n`
  const app = await createApp({
    "app/settings.data": 'name = "marked"\n',
    "app/logo.svg": SVG,
    "app/pages/index.ts": text,
    "app/pages/about.ts": toml,
  })
  apps.push(app)
  const step = oneTypeStep(await createContext({ rootDir: app.root, dev: true }))
  const load = async (page: string, source: string) => {
    const path = join(app.root, "app/pages", page)
    await Bun.write(path, source)
    return runChain([step], source, {
      id: path,
      path,
      namespace: "file",
      loader: "ts",
      target: "client",
      dev: true,
      rootDir: app.root,
      source,
    })
  }
  const message = `app/pages/about.ts:2:20: HAMUR_E1424 app/settings.data is imported with type "text" and type "toml"; hamur build takes both, hamur dev takes one type per file`
  await load("index.ts", text)
  await load("index.ts", text)
  await expect(load("about.ts", toml)).rejects.toThrow(message)
  await load("second.ts", text)
  await Bun.write(join(app.root, "app/pages/second.ts"), `export default () => "second";\n`)
  await expect(load("about.ts", toml)).rejects.toThrow(message)
  await Bun.write(join(app.root, "app/pages/index.ts"), `export default () => "home";\n`)
  await load("about.ts", toml)
  const unused = `import raw from "../settings.data" with { type: "text" };`
  await load("notes.ts", `// ${unused}\nexport const example = '${unused}';\n`)
  await load("notes.vue", `<script setup lang="ts">\n// ${unused}\n</script>\n<template><p>It's here</p></template>\n`)
  await load(
    "logo.ts",
    `import raw from "../logo.svg" with { type: "text" };\nimport url from "../logo.svg";\nexport default () => raw + url;\n`,
  )
  await expect(
    load(
      "both.ts",
      `import a from "../logo.svg" with { type: "text" };\nimport b from "../logo.svg" with { type: "xml" };\nexport default () => a + b;\n`,
    ),
  ).rejects.toThrow(`app/pages/both.ts:2:1: HAMUR_E1424 app/logo.svg is imported with type "text" and type "xml"`)
})

test("a module a plugin makes imports an asset as text and as a URL", async () => {
  const plugin = `{ name: "art", setup(build) {
    build.onResolve({ filter: /^virtual:art$/ }, () => ({ path: "art", namespace: "art" }));
    build.onLoad({ filter: /./, namespace: "art" }, () => ({
      contents: 'import raw from "./a.svg" with { type: "text" };\\nimport url from "./b.svg";\\nexport default raw + url;',
      loader: "js",
      resolveDir: import.meta.dir + "/app",
    }));
  } }`
  const { client, server } = await buildAll(
    { "app/pages/index.ts": `import art from "virtual:art";\nexport default () => art;` },
    `{ framework: "fake", build: { plugins: [${plugin}] } }`,
  )
  for (const bundle of [client, server]) {
    expect(bundle).toContain("<circle r=")
    expect(bundle).toMatch(/\/_hamur\/b-[a-z0-9]+\.svg/)
    expect(bundle).not.toMatch(/\/_hamur\/a-[a-z0-9]+\.svg/)
  }
}, 30_000)

test.each([
  [
    "vue",
    `<script setup lang="ts">\nimport raw from "../a.svg" with { type: "text" };\nimport url from "../b.svg";\nconst load = () => import("../c.svg", { with: { type: "text" } });\n</script>\n\n<template>\n  <p @click="load">{{ raw }} {{ url }}</p>\n</template>\n`,
  ],
  [
    "svelte",
    `<script lang="ts">\n  import raw from "../a.svg" with { type: "text" };\n  import url from "../b.svg";\n  const load = () => import("../c.svg", { with: { type: "text" } });\n</script>\n\n<button type="button" onclick={load}>{raw} {url}</button>\n`,
  ],
])(
  "the attribute of an import in a .%s file picks the loader",
  async (framework, page) => {
    const { client } = await buildAll({ [`app/pages/index.${framework}`]: page }, `{ framework: "${framework}" }`)
    expect(client).toContain("<circle r=")
    expect(client).toContain("<!--c-->")
    expect(client).toMatch(/\/_hamur\/b-[a-z0-9]+\.svg/)
    expect(client).not.toMatch(/\/_hamur\/[ac]-[a-z0-9]+\.svg/)
  },
  60_000,
)

test.each([
  [
    "scss",
    `HAMUR_E1426 Sass needs the @hamur/css module: install @hamur/css and sass and add css() to use in hamur.config.ts`,
  ],
  [
    "sass",
    `HAMUR_E1426 Sass needs the @hamur/css module: install @hamur/css and sass and add css() to use in hamur.config.ts`,
  ],
  [
    "less",
    `HAMUR_E1426 Less needs the @hamur/css module: install @hamur/css and less and add css() to use in hamur.config.ts`,
  ],
  [
    "styl",
    `HAMUR_E1426 Stylus needs the @hamur/css module: install @hamur/css and stylus and add css() to use in hamur.config.ts`,
  ],
] as const)(
  "an uncompiled .%s import fails the client and server builds and emits no file",
  async (extension, message) => {
    const app = await createApp({
      "app/pages/index.ts": `import "../main.${extension}";\nexport default () => "home";`,
      [`app/main.${extension}`]: `.a { color: red; }`,
    })
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    await expect(buildClient(hamur)).rejects.toThrow(`The client build failed:\napp/main.${extension}: ${message}`)
    await expect(buildServer(hamur)).rejects.toThrow(`The server build failed:\napp/main.${extension}: ${message}`)
    expect(
      (await readdir(join(app.root, ".output/public/_hamur"), { recursive: true }).catch(() => [])).filter((file) =>
        file.endsWith(`.${extension}`),
      ),
    ).toEqual([])
  },
)

test("a module plugin that loads .scss takes precedence over the preprocessor guard", async () => {
  const plugin = `{ name: "stub-scss", setup(build) { build.onLoad({ filter: /\\.scss$/ }, () => ({ contents: ".stubbed{color:red}", loader: "css" })); } }`
  const app = await createApp(
    {
      "app/pages/index.ts": `import "../main.scss";\nexport default () => "home";`,
      "app/main.scss": `.a { color: red; }`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { plugins: [${plugin}] } }));`,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await buildClient(hamur)
  const dir = join(app.root, ".output/public/_hamur")
  const css = (
    await Promise.all(
      (await readdir(dir)).filter((file) => file.endsWith(".css")).map((file) => Bun.file(join(dir, file)).text()),
    )
  ).join("\n")
  expect(css).toContain(".stubbed")
})

const text = (value: string): number[] => [...value].map((char) => char.charCodeAt(0))
const PNG_300x200 = new Uint8Array([
  0x89,
  ...text("PNG"),
  0x0d,
  0x0a,
  0x1a,
  0x0a,
  0,
  0,
  0,
  13,
  ...text("IHDR"),
  0,
  0,
  1,
  44,
  0,
  0,
  0,
  200,
  8,
  6,
  0,
  0,
  0,
])

async function metaApp(files: Record<string, string>) {
  const app = await createApp(files)
  apps.push(app)
  await Bun.write(join(app.root, "app/hero.png"), PNG_300x200)
  await Bun.write(join(app.root, "app/bad.png"), new Uint8Array(40))
  await Bun.write(join(app.root, "app/doc.pdf"), new Uint8Array(40))
  return createContext({ rootDir: app.root })
}

test("?meta of a 300x200 PNG is { src, width, height, format } in the client and server bundles, src is the plain import's URL, and the file is emitted once", async () => {
  const hamur = await metaApp({
    "app/pages/index.ts": `import hero from "../hero.png?meta";\nimport url from "../hero.png";\nexport default () => JSON.stringify(hero) + "|" + url;`,
  })
  await buildOutput(hamur)
  const texts = async (dir: string, extension: RegExp) =>
    (
      await Promise.all(
        (await readdir(dir, { recursive: true }))
          .filter((file) => extension.test(file))
          .map((file) => Bun.file(join(dir, file)).text()),
      )
    ).join("\n")
  const fields = /"?width"?:\s*300,\s*"?height"?:\s*200,\s*"?format"?:\s*"png"/
  for (const bundle of [
    await texts(join(hamur.options.rootDir, ".output/public/_hamur"), /\.js$/),
    await texts(join(hamur.options.rootDir, ".output/server"), /\.mjs$/),
  ]) {
    expect(bundle).toMatch(fields)
    expect(new Set(bundle.match(/\/_hamur\/hero-[a-z0-9]+\.png/g)).size).toBe(1)
  }
  expect(
    (await readdir(join(hamur.options.rootDir, ".output/public/_hamur"))).filter((file) => file.startsWith("hero-")),
  ).toHaveLength(1)
})

test.each([
  [
    `import a from "../hero.png?size";`,
    `app/pages/index.ts: HAMUR_E1423 "../hero.png?size": unknown query ?size (?raw, ?url, ?inline, ?script, ?worker, ?sharedworker; ?meta, ?placeholder, ?component for images; ?init, ?module for .wasm)`,
  ],
  [
    `import a from "../hero.png?meta&placeholder";`,
    `app/pages/index.ts: "../hero.png?meta&placeholder": one query per import (?worker&url and ?worker&inline are the only pairs)`,
  ],
  [
    `import a from "../hero.png?meta" with { type: "text" };`,
    `app/pages/index.ts:1:1: HAMUR_E1421 use either ?meta or with { type }, not both`,
  ],
  [
    `import a from "../doc.pdf?meta";`,
    `app/pages/index.ts: "../doc.pdf?meta": ?meta takes PNG, JPEG, GIF, WebP, AVIF or SVG files`,
  ],
  [`import a from "../bad.png?meta";`, `app/bad.png: HAMUR_E1455 not a PNG file (no IHDR chunk)`],
])("a bad ?meta import fails the build with the importer and the file named: %s", async (statement, message) => {
  const hamur = await metaApp({ "app/pages/index.ts": `${statement}\nexport default () => String(a);` })
  await expect(buildClient(hamur)).rejects.toThrow(message)
})

const PNG_1x1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
)

test("?placeholder is the ThumbHash data URL of the file, in the client and server bundles, and the file is not emitted", async () => {
  const hamur = await metaApp({
    "app/pages/index.ts": `import blur from "../photo.png?placeholder";\nexport default () => blur;`,
  })
  await Bun.write(join(hamur.options.rootDir, "app/photo.png"), PNG_1x1)
  await buildOutput(hamur)
  const expected = await new Bun.Image(
    await Bun.file(join(hamur.options.rootDir, "app/photo.png")).bytes(),
  ).placeholder()
  expect(expected.startsWith("data:image/png;base64,")).toBe(true)
  expect(expected.length).toBeLessThan(4096)
  const texts = async (dir: string, extension: RegExp) =>
    (
      await Promise.all(
        (await readdir(dir, { recursive: true }))
          .filter((file) => extension.test(file))
          .map((file) => Bun.file(join(dir, file)).text()),
      )
    ).join("\n")
  for (const bundle of [
    await texts(join(hamur.options.rootDir, ".output/public/_hamur"), /\.js$/),
    await texts(join(hamur.options.rootDir, ".output/server"), /\.mjs$/),
  ])
    expect(bundle).toContain(expected)
  expect(
    (await readdir(join(hamur.options.rootDir, ".output/public/_hamur"))).filter((file) => file.startsWith("photo-")),
  ).toHaveLength(0)
})

test.each([
  [
    `import a from "../hero.avif?placeholder";`,
    `app/pages/index.ts: "../hero.avif?placeholder": ?placeholder takes PNG, JPEG, WebP or GIF files`,
  ],
  [
    `import a from "../doc.pdf?placeholder";`,
    `app/pages/index.ts: "../doc.pdf?placeholder": ?placeholder takes PNG, JPEG, WebP or GIF files`,
  ],
  [`import a from "../bad.png?placeholder";`, `app/bad.png: HAMUR_E1425 Bun.Image could not decode the file`],
])("a bad ?placeholder import fails the build with the file named: %s", async (statement, message) => {
  const hamur = await metaApp({ "app/pages/index.ts": `${statement}\nexport default () => String(a);` })
  await Bun.write(join(hamur.options.rootDir, "app/hero.avif"), new Uint8Array(40))
  await expect(buildClient(hamur)).rejects.toThrow(message)
})

const HOSTILE_SVG = `<svg viewBox="0 0 1 1" onload="alert(1)"><script>alert(2)</script><rect/></svg>`

test("?component of an SVG loads the module the adapter's svgComponent gives for the sanitised file, in the client and server bundles", async () => {
  const app = await createApp({
    "app/pages/index.ts": `import logo from "../logo.svg?component";\nexport default () => logo;`,
    "app/logo.svg": HOSTILE_SVG,
  })
  apps.push(app)
  await app.write(
    "node_modules/@hamur/adapter-fake/adapter.js",
    `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: [],
  svgComponent: { types: "string", module: (svg) => ({ contents: "export default " + JSON.stringify("svg:" + Object.keys(svg.attrs).join(",") + ":" + svg.children.map((child) => child.tag).join(",") + ":" + /[\\\\/]app[\\\\/]logo\\.svg$/.test(svg.file)), extension: ".js" }) } };`,
  )
  const hamur = await createContext({ rootDir: app.root })
  await buildOutput(hamur)
  const texts = async (dir: string, extension: RegExp) =>
    (
      await Promise.all(
        (await readdir(dir, { recursive: true }))
          .filter((file) => extension.test(file))
          .map((file) => Bun.file(join(dir, file)).text()),
      )
    ).join("\n")
  for (const bundle of [
    await texts(join(app.root, ".output/public/_hamur"), /\.js$/),
    await texts(join(app.root, ".output/server"), /\.mjs$/),
  ]) {
    expect(bundle).toContain("svg:viewBox:rect:true")
    expect(bundle).not.toContain("alert(")
  }
  expect(
    (await readdir(join(hamur.options.buildDir, "svg"))).filter((file) => /^logo-[a-z0-9]{8}\.js$/.test(file)),
  ).toHaveLength(1)
})

test.each([
  [
    `import a from "../logo.svg?component";`,
    `app/pages/index.ts: HAMUR_E1422 @hamur/adapter-fake has no svgComponent; import "../logo.svg" for its URL`,
  ],
  [
    `import a from "../hero.png?component";`,
    `app/pages/index.ts: "../hero.png?component": ?component takes .svg files`,
  ],
  [
    `import a from "../logo.svg?component" with { type: "text" };`,
    `app/pages/index.ts:1:1: HAMUR_E1421 use either ?component or with { type }, not both`,
  ],
])("a bad ?component import fails the build with the importer named: %s", async (statement, message) => {
  const hamur = await metaApp({
    "app/pages/index.ts": `${statement}\nexport default () => String(a);`,
    "app/logo.svg": HOSTILE_SVG,
  })
  await expect(buildClient(hamur)).rejects.toThrow(message)
})

async function buildWith(files: Record<string, string>, assetsInclude?: string[]) {
  const app = await createApp(files)
  apps.push(app)
  const hamur = await createContext({
    rootDir: app.root,
    ...(assetsInclude ? { overrides: { build: { assetsInclude } } } : {}),
  })
  await buildOutput(hamur)
  const texts = async (dir: string, extension: RegExp) =>
    (
      await Promise.all(
        (await readdir(dir, { recursive: true }))
          .filter((file) => extension.test(file))
          .map((file) => Bun.file(join(dir, file)).text()),
      )
    ).join("\n")
  const publicDir = join(app.root, ".output/public/_hamur")
  return {
    client: await texts(publicDir, /\.js$/),
    server: await texts(join(app.root, ".output/server"), /\.mjs$/),
    emitted: await readdir(publicDir),
    hamur,
    app,
  }
}

test.each([
  ["clip.mov", "mov"],
  ["subs.vtt", "vtt"],
  ["site.webmanifest", "webmanifest"],
] as const)(
  "%s imported from a page is one /_hamur/ URL in both bundles and a file in the client output",
  async (name, extension) => {
    const stem = name.slice(0, name.indexOf("."))
    const { client, server, emitted } = await buildWith({
      [`app/${name}`]: "content",
      "app/pages/index.ts": `import url from "../${name}";\nexport default () => url;`,
    })
    const found = [client, server].map(
      (bundle) => bundle.match(new RegExp(`/_hamur/(${stem}-[a-z0-9]+\\.${extension})`))?.[1],
    )
    expect(found[0]).toBeDefined()
    expect(found[1]).toBe(found[0])
    expect(emitted).toContain(found[0]!)
  },
)

test("model.glb with assetsInclude [glb] is one /_hamur/ URL in both bundles", async () => {
  const { client, server, emitted } = await buildWith(
    { "app/model.glb": "glTF", "app/pages/index.ts": `import url from "../model.glb";\nexport default () => url;` },
    ["glb"],
  )
  const found = [client, server].map((bundle) => bundle.match(/\/_hamur\/(model-[a-z0-9]+\.glb)/)?.[1])
  expect(found[0]).toBeDefined()
  expect(found[1]).toBe(found[0])
  expect(emitted).toContain(found[0]!)
})

test("model.glb without assetsInclude fails both builds with the has no loader message", async () => {
  const app = await createApp({
    "app/model.glb": "glTF",
    "app/pages/index.ts": `import url from "../model.glb";\nexport default () => url;`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const message = `app/pages/index.ts: HAMUR_E1427 "../model.glb" has no loader; add "glb" to build.assetsInclude for its URL, or import it with ?raw or ?url`
  await expect(buildClient(hamur)).rejects.toThrow(message)
  await expect(buildServer(hamur)).rejects.toThrow(message)
})

test("a .glsl imported with type text builds and is the file's text", async () => {
  const { client, server } = await buildWith({
    "app/shader.glsl": "void main() { gl_FragColor = vec4(1.0); }",
    "app/pages/index.ts": `import source from "../shader.glsl" with { type: "text" };\nexport default () => source;`,
  })
  for (const bundle of [client, server]) expect(bundle).toContain("gl_FragColor")
})

test("the static server answers .vtt and .webmanifest with their types", () => {
  expect(contentType("/_hamur/subs-1.vtt")).toBe("text/vtt; charset=utf-8")
  expect(contentType("/_hamur/site-1.webmanifest")).toStartWith("application/manifest+json")
})

test("loaderGuard passes the files of the app adapter and of every island adapter", async () => {
  const app = await createApp({
    "app/Root.svelte": "<p/>",
    "app/Card.vue": "<p/>",
    "app/model.glb": "x",
    "app/pages/index.ts": `import "../Root.svelte";\nexport default () => "";`,
  })
  apps.push(app)
  const base = await createContext({ rootDir: app.root })
  const hamur = {
    ...base,
    adapter: { ...base.adapter, extensions: [".vue"] },
    islandLibraries: [{ ...base.adapter, extensions: [".svelte"] }],
  } as typeof base
  let resolve!: (args: Record<string, string>) => unknown
  let filter!: RegExp
  loaderGuard(hamur).setup({
    onResolve: (constraints: { filter: RegExp }, callback: typeof resolve) => (
      (filter = constraints.filter),
      (resolve = callback)
    ),
  } as never)
  const importer = join(app.root, "app/pages/index.ts")
  const args = (path: string) => ({
    path,
    importer,
    resolveDir: join(app.root, "app/pages"),
    kind: "import-statement",
    namespace: "file",
  })
  expect(filter.test("../Root.svelte")).toBe(false)
  expect(filter.test("../Card.vue")).toBe(false)
  expect(filter.test("../model.glb")).toBe(true)
  expect(() => resolve(args("../model.glb"))).toThrow(`"../model.glb" has no loader`)
})

const sqliteError = (file: string, line: number) =>
  `${file}:${line}:1: HAMUR_E1428 "../my.db" cannot be imported with { type: "sqlite" } in code the client bundle reaches; the "sqlite" loader needs target "bun", so open the database in server code`

async function sqliteApp(framework: string, files: Record<string, string>, transforms: TransformOptions[] = []) {
  const app = await createApp(
    { "app/my.db": "SQLite format 3\0", ...files },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "${framework}" }));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  const module = defineModule({ meta: { name: "sqlite-guard-test" }, setup: () => transforms.forEach(addTransform) })
  return createContext({ rootDir: app.root, overrides: { use: [module()] } })
}

test("hamur:sqlite-guard names the line of the .tsx as written when a pre transform shifts it by two lines", async () => {
  const shift: TransformOptions = {
    name: "shift",
    enforce: "pre",
    filter: { id: /index\.tsx$/ },
    transform: (code) => `// one\n// two\n${code}`,
  }
  const hamur = await sqliteApp(
    "react",
    {
      "app/pages/index.tsx": `const label = "db";\nimport db from "../my.db" with { type: "sqlite" };\nexport default function Page() {\n  return <p>{label}{String(db)}</p>;\n}\n`,
    },
    [shift],
  )
  await expect(buildClient(hamur)).rejects.toThrow(sqliteError("app/pages/index.tsx", 2))
}, 30_000)

test("hamur:sqlite-guard names the line of the .vue file as written, not of its compiled script", async () => {
  const hamur = await sqliteApp("vue", {
    "app/pages/index.vue": `<template>\n  <p>{{ String(db) }}</p>\n</template>\n<script setup lang="ts">\nimport db from "../my.db" with { type: "sqlite" };\n</script>\n`,
  })
  await expect(buildClient(hamur)).rejects.toThrow(sqliteError("app/pages/index.vue", 5))
}, 30_000)

test("hamur:sqlite-guard still reads a file that a plugin put first by build:client:config loads", async () => {
  const app = await createApp({
    "app/my.db": "SQLite format 3\0",
    "app/pages/index.ts": `import db from "../my.db" with { type: "sqlite" };\nexport default () => String(db);`,
  })
  apps.push(app)
  const first: Bun.BunPlugin = {
    name: "first",
    setup: (build) =>
      void build.onLoad({ filter: /index\.ts$/ }, async ({ path }) => ({
        contents: await Bun.file(path).text(),
        loader: "ts",
      })),
  }
  const module = defineModule({
    meta: { name: "first-plugin" },
    setup: (_options, hamur) =>
      void hamur.hooks.hook("build:client:config", (config) => void (config.plugins ??= []).unshift(first)),
  })
  const hamur = await createContext({ rootDir: app.root, overrides: { use: [module()] } })
  await expect(buildClient(hamur)).rejects.toThrow(sqliteError("app/pages/index.ts", 1))
}, 30_000)
