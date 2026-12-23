import { afterEach, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { basename, isAbsolute, join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { addBuildLogSink } from "../log/index.ts"
import { serverTargetOf } from "../presets/index.ts"
import { buildClient } from "./client.ts"
import { createContext, rescanSources } from "./context.ts"
import { kitState } from "../kit/context.ts"
import { ssrBuildConfig } from "../dev/ssr.ts"
import { createDevPageStyles, pageStyles, preparePageStyles } from "./page-styles.ts"
import { pageComponentFile, serverComponentFile, serverStyleEntries } from "./server-only-pages.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const sheet = (name: string) => `.sheet-${name} { --name: "${name}" }`

const FILES = {
  "app/components/base.module.css": sheet("base"),
  "app/components/badge.module.css": `.sheet-badge { composes: sheet-base from "./base.module.css"; --name: "badge" }`,
  "app/components/Badge.ts": `import styles from "./badge.module.css"; export const badge = () => styles["sheet-badge"];`,
  "app/components/card.css": sheet("card"),
  "app/components/Card.ts": `import { badge } from "./Badge.ts"; import "./card.css"; export const card = () => "card" + badge();`,
  "app/components/later.css": sheet("later"),
  "app/components/Later.ts": `import { card } from "./Card.ts"; import "./later.css"; export const later = () => "later" + card();`,
  "app/styles/home.css": sheet("home"),
  "app/styles/about.css": sheet("about"),
  "app/styles/lazy.css": sheet("lazy"),
  "app/pages/index.ts": `import { card } from "../components/Card.ts"; import "../styles/home.css"; export default () => card();`,
  "app/pages/about.ts": `import "../components/card.css"; import { badge } from "../components/Badge.ts"; import { card } from "../components/Card.ts"; import "../styles/about.css"; import "../components/card.css"; export default () => badge() + card();`,
  "app/pages/lazy.ts": `import "../styles/lazy.css"; export default () => { void import("../components/Later.ts").then(({ later }) => later()); return "lazy"; };`,
  "app/pages/kit.ts": `import { used } from "styled-kit"; export default () => used();`,
  "app/pages/plain.ts": `export default () => "plain";`,
  "node_modules/styled-kit/package.json": JSON.stringify({
    name: "styled-kit",
    version: "1.0.0",
    type: "module",
    main: "index.js",
    sideEffects: ["*.css"],
  }),
  "node_modules/styled-kit/index.js": `export { used } from "./used.js"; export { unused } from "./unused.js";`,
  "node_modules/styled-kit/used.js": `import "./used.css"; export const used = () => "used";`,
  "node_modules/styled-kit/unused.js": `import "./unused.css"; export const unused = () => "unused";`,
  "node_modules/styled-kit/used.css": sheet("used"),
  "node_modules/styled-kit/unused.css": sheet("unused"),
}
const PAGES = ["index", "about", "lazy", "kit", "plain"]

test.each([
  ["bun", "bun"],
  ["node", "node"],
  ["cloudflare", "browser"],
] as const)(
  "with the %s preset each page lists its stylesheets in the order of the client build, and nothing is written",
  async (preset, target) => {
    const app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}" }));`,
    )
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    expect(serverTargetOf(hamur.options)).toBe(target)

    const page = (name: string) => join(app.root, "app/pages", `${name}.ts`)
    const styles = await pageStyles(hamur, PAGES.map(page))
    expect(existsSync(join(app.root, ".output"))).toBe(false)
    const specifiers = [...styles.values()].flat()
    expect(specifiers.filter((specifier) => !isAbsolute(specifier) || !specifier.endsWith(".css"))).toEqual([])
    const listed = Object.fromEntries(
      PAGES.map((name) => [name, styles.get(page(name))!.map((specifier) => basename(specifier).split(".")[0]!)]),
    )

    const { manifest } = await buildClient(hamur)
    const linked: Record<string, string[]> = {}
    for (const name of PAGES) {
      const css = await Promise.all(
        manifest.routes[name]!.css.map((url) => Bun.file(join(app.root, ".output/public", url)).text()),
      )
      linked[name] = [...css.join("\n").matchAll(/sheet-([a-z]+)/g)].map((match) => match[1]!)
    }

    const { lazy, ...rest } = listed
    const { lazy: own, ...others } = linked
    expect(rest).toEqual(others)
    expect(listed["index"]).toEqual(["base", "badge", "card", "home"])
    expect(listed["about"]!.toSorted()).toEqual(["about", "badge", "base", "card"])
    // The stylesheets of an import() are files of their own on a page the client hydrates.
    expect(lazy!.toSorted()).toEqual(["badge", "base", "card", "later", "lazy"])
    expect(own).toEqual(["lazy"])
    expect(listed["kit"]).toContain("used")
    expect(listed["plain"]).toEqual([])
  },
  60_000,
)

test("no build runs without a file", async () => {
  const app = await createApp({ "app/pages/index.ts": FILES["app/pages/plain.ts"] })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  hamur.hooks.hook("build:server:config", () => {
    throw new Error("a build ran")
  })
  expect(await pageStyles(hamur, [])).toEqual(new Map())
}, 60_000)

const ISLAND_ADAPTER = `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", islandEntry: "@hamur/adapter-fake/client", peers: [] };`

/** An app whose fake adapter renders islands. */
async function islandApp(
  files: Record<string, string>,
  config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", islands: true }));`,
) {
  const app = await createApp(files, config)
  apps.push(app)
  await app.write("node_modules/@hamur/adapter-fake/adapter.js", ISLAND_ADAPTER)
  return app
}

const names = (specifiers: string[] | undefined) => specifiers?.map((specifier) => basename(specifier))

test("a style language's file, its CSS module and a template's .css are listed, and ?inline and ?url are values", async () => {
  const app = await createApp(
    {
      "app/styles/theme.scss": "$c: red; .theme { color: $c }",
      "app/styles/box.module.scss": "$c: red; .box { color: $c }",
      "app/styles/raw.css": sheet("raw"),
      "app/styles/link.css": sheet("link"),
      "app/pages/index.ts": `import "../styles/theme.scss"; import styles from "../styles/box.module.scss"; import raw from "../styles/raw.css?inline"; import link from "../styles/link.css?url"; import "#hamur/extra.css"; export default () => styles.box + raw + link;`,
    },
    `import { addTemplate, defineModule } from "hamur/kit";
const extra = defineModule({ meta: { name: "extra" }, setup() { addTemplate({ filename: "extra.css", getContents: () => ".extra { color: red }" }); } });
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [extra()] }));`,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  kitState(hamur).stylePreprocessor = {
    by: "test",
    preprocess: async ({ code }) => ({ code: code.replace("$c: red;", "").replace("$c", "red"), dependencies: [] }),
  }
  const page = join(app.root, "app/pages/index.ts")
  expect(names((await pageStyles(hamur, [page])).get(page))).toEqual(["theme.scss", "box.scss-module.css", "extra.css"])
}, 60_000)

test("the client module of an island page imports its list, the stylesheets of the islands it renders included", async () => {
  const app = await islandApp({
    "app/components/card.css": sheet("card"),
    "app/components/Card.ts": `import "./card.css"; export const card = () => "card";`,
    "app/islands/counter.css": sheet("counter"),
    "app/islands/Counter.ts": `import { card } from "../components/Card.ts"; import "./counter.css"; export default () => card();`,
    "app/styles/home.css": sheet("home"),
    "app/pages/index.ts": `import Counter from "../islands/Counter.ts"; import "../styles/home.css"; export const meta = { hydrate: "islands" }; export default () => String(Counter);`,
  })
  const hamur = await createContext({ rootDir: app.root })
  await preparePageStyles(hamur)
  const text = await Bun.file(pageComponentFile(hamur, hamur.routes[0]!, "client")).text()
  expect([...text.matchAll(/^import "([^"]+)";$/gm)].map((match) => match[1]!)).toEqual([
    "../../app/components/card.css",
    "../../app/islands/counter.css",
    "../../app/styles/home.css",
  ])
}, 60_000)

/** `setup` of a plugin that answers `virtual:theme.css` in a namespace of its own and loads `.scss` files, giving the server `server`. */
const themePlugin = (server: string) => `{ name: "theme", setup(build) {
  const load = (css) => () => build.config.target === "browser" ? { contents: css, loader: "css" } : ${server};
  build.onResolve({ filter: /^virtual:theme\\.css$/ }, () => ({ path: "theme", namespace: "acme" }));
  build.onLoad({ filter: /.*/, namespace: "acme" }, load(".sheet-theme { color: red }"));
  build.onLoad({ filter: /\\.scss$/ }, load(".sheet-scss { color: red }"));
} }`

test.each([
  ["CSS", `{ contents: css, loader: "css" }`],
  ["an empty module", `{ contents: "", loader: "js" }`],
  ["a module with exports", `{ contents: "export const box = 'box'", loader: "js" }`],
])(
  "the stylesheets a plugin answers are linked in their place when it gives the server %s",
  async (_, server) => {
    const app = await islandApp(
      {
        "app/styles/first.css": sheet("first"),
        "app/styles/last.css": sheet("last"),
        "app/components/card.scss": "$c: red;",
        "app/components/Card.ts": `import "./card.scss"; export const card = () => "card";`,
        "app/pages/index.ts": `import "../styles/first.css"; import { card } from "../components/Card.ts"; import "virtual:theme.css"; import "../styles/last.css"; export const meta = { hydrate: "islands" }; export default () => card();`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", islands: true, build: { plugins: [${themePlugin(server)}] } }));`,
    )
    const hamur = await createContext({ rootDir: app.root })
    const page = hamur.routes[0]!.file
    const list = (await pageStyles(hamur, [page])).get(page)!
    expect(names(list)).toEqual(["first.css", "card.scss", "virtual:theme.css", "last.css"])
    const { manifest } = await buildClient(hamur)
    const css = await Promise.all(
      manifest.routes["index"]!.css.map((url) => Bun.file(join(app.root, ".output/public", url)).text()),
    )
    expect([...css.join("\n").matchAll(/sheet-([a-z]+)/g)].map((match) => match[1]!)).toEqual([
      "first",
      "scss",
      "theme",
      "last",
    ])
  },
  60_000,
)

test("a stylesheet a plugin answers for a relative import with no file fails naming the page and the import", async () => {
  const app = await createApp(
    { "app/pages/blog.ts": `import "./theme.css"; export default () => "blog";` },
    `const theme = { name: "theme", setup(build) {
  build.onResolve({ filter: /^\\.\\/theme\\.css$/ }, () => ({ path: "theme", namespace: "acme" }));
  build.onLoad({ filter: /.*/, namespace: "acme" }, () => ({ contents: ".theme { color: red }", loader: "css" }));
} };
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { plugins: [theme] } }));`,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await expect(pageStyles(hamur, [join(app.root, "app/pages/blog.ts")])).rejects.toThrow(
    "HAMUR_E1477 app/pages/blog.ts renders on the server only and loads the stylesheet ./theme.css from a plugin, which the client build cannot import; import it in a layout, or by a name that does not depend on the importing file, such as virtual:theme.css",
  )
}, 60_000)

test("an import a plugin answers with an empty module on the server, by a name that says no stylesheet, warns once", async () => {
  const app = await createApp(
    { "app/pages/blog.ts": `import "virtual:theme"; export default () => "blog";` },
    `const theme = { name: "theme", setup(build) {
  build.onResolve({ filter: /^virtual:theme$/ }, () => ({ path: "theme", namespace: "acme" }));
  build.onLoad({ filter: /.*/, namespace: "acme" }, () => ({ contents: "", loader: "js" }));
} };
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { plugins: [theme] } }));`,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const page = join(app.root, "app/pages/blog.ts")
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  try {
    for (let run = 0; run < 2; run++) expect((await pageStyles(hamur, [page])).get(page)).toEqual([])
  } finally {
    remove()
  }
  const warnings = lines.filter((line) => line.includes("HAMUR_W1478"))
  expect(warnings).toHaveLength(1)
  expect(warnings[0]).toContain("app/pages/blog.ts imports virtual:theme, which a plugin answers with an empty module")
}, 60_000)

test("a page of a layer outside the app's folder is listed and built beside a page of the app", async () => {
  const layer = await createApp(
    {
      "app/components/card.css": sheet("card"),
      "app/components/Card.ts": `import "./card.css"; export const card = () => "card";`,
      "app/pages/terms.ts": `import { card } from "../components/Card.ts"; export const meta = { hydrate: "islands" }; export default () => card();`,
    },
    `import { defineConfig } from "hamur";\nexport default defineConfig(() => ({}));`,
  )
  apps.push(layer)
  const app = await islandApp(
    {
      "app/styles/home.css": sheet("home"),
      "app/pages/index.ts": `import "../styles/home.css"; export const meta = { hydrate: "islands" }; export default () => "home";`,
    },
    `import layer from ${JSON.stringify(join(layer.root, "hamur.config.ts"))};\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", islands: true, use: [layer()] }));`,
  )
  const hamur = await createContext({ rootDir: app.root })
  const { manifest } = await buildClient(hamur)
  const linked = async (name: string) =>
    (
      await Promise.all(manifest.routes[name]!.css.map((url) => Bun.file(join(app.root, ".output/public", url)).text()))
    ).join("\n")
  expect(await linked("index")).toContain("sheet-home")
  expect(await linked("terms")).toContain("sheet-card")
}, 60_000)

test("what a build:server:config hook sets for the output does not reach the listing, and a plugin it adds does", async () => {
  const app = await createApp({
    "app/styles/home.css": sheet("home"),
    "app/styles/added.css": sheet("added"),
    "app/pages/index.ts": `import "../styles/home.css"; import "virtual:added"; export default () => "home";`,
    "app/pages/other.ts": `export default () => "other";`,
  })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const outdir = join(app.root, "hook-output")
  hamur.hooks.hook("build:server:config", (config) => {
    const naming = config.naming as { entry: string; chunk: string }
    naming.entry = join(config.outdir!, naming.entry)
    naming.chunk = "c/[hash].mjs"
    expect(config.splitting).toBe(true)
    Object.assign(config, {
      entrypoints: [join(app.root, "app/pages/other.ts")],
      outdir,
      minify: true,
      sourcemap: "linked",
      banner: "/* banner */ .banner{color:red}",
    })
    config.plugins!.push({
      name: "added",
      setup(build) {
        build.onResolve({ filter: /^virtual:added$/ }, () => ({ path: join(app.root, "app/styles/added.css") }))
      },
    })
  })
  const page = join(app.root, "app/pages/index.ts")
  expect(names((await pageStyles(hamur, [page])).get(page))).toEqual(["home.css", "added.css"])
  expect(existsSync(outdir)).toBe(false)
}, 60_000)

test("a client build lists stylesheets, as the trace step client/page-styles, only for an island page or a server-only page", async () => {
  const built = async (meta: string) => {
    const app = await islandApp({
      "app/styles/home.css": sheet("home"),
      "app/components/Home.ts": `import "../styles/home.css"; export const home = () => "home";`,
      "app/pages/index.ts": `import { home } from "../components/Home.ts"; ${meta} export default () => home();`,
    })
    const hamur = await createContext({ rootDir: app.root })
    let calls = 0
    hamur.hooks.hook("build:server:config", () => void calls++)
    const { manifest } = await buildClient(hamur)
    const steps = hamur.trace.events().filter(({ name }) => name === "client/page-styles")
    return { calls, steps: steps.length, css: manifest.routes.index!.css.length }
  }
  expect(await built("")).toEqual({ calls: 0, steps: 0, css: 1 })
  expect(await built(`export const meta = { hydrate: "islands" };`)).toEqual({ calls: 1, steps: 1, css: 1 })
}, 60_000)

test("in dev a save the lists do not depend on runs no build; an edit of a file they read and another page do", async () => {
  const island = (body: string) => `${body} export const meta = { hydrate: "islands" }; export default () => "page";`
  const app = await islandApp({
    "app/styles/home.css": sheet("home"),
    "app/styles/card.css": sheet("card"),
    "app/components/Card.ts": `export const card = "card";`,
    "app/pages/index.ts": island(
      `import "../styles/home.css"; import { card } from "../components/Card.ts"; void card;`,
    ),
    "app/pages/other.ts": `export default () => "other";`,
  })
  const hamur = await createContext({ rootDir: app.root, dev: true })
  const at = (path: string) => join(app.root, path)
  let builds = 0
  const errors: unknown[] = []
  const styles = createDevPageStyles(
    hamur,
    (context, entrypoints, marks) => {
      builds++
      const config = ssrBuildConfig(context, at(".hamur/dev"), [], async (file) => file, marks)
      return { ...config, entrypoints }
    },
    (error) => void errors.push(error),
  )
  expect(await styles.refresh()).toBe(true)
  expect(builds).toBe(1)

  for (const saved of [[], [at("app/pages/other.ts")], [at("app/styles/home.css")]])
    expect(await styles.refresh(saved)).toBe(false)
  expect(builds).toBe(1)

  await app.write("app/components/Card.ts", `import "../styles/card.css"; export const card = "card";`)
  expect(await styles.refresh([at("app/components/Card.ts")])).toBe(true)
  expect(builds).toBe(2)
  const index = hamur.routes.find((route) => route.file === at("app/pages/index.ts"))!
  expect(await Bun.file(pageComponentFile(hamur, index, "client")).text()).toContain("app/styles/card.css")

  await app.write("app/pages/other.ts", island(`import "../styles/card.css";`))
  await rescanSources(hamur)
  expect(await styles.refresh([])).toBe(true)
  expect(builds).toBe(3)
  expect(errors).toEqual([])
}, 60_000)

const COMPONENT_ADAPTER = `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: [], serverComponent: { module: ({ name, target, file }) => ({ contents: target === "server" && file ? "import component from " + JSON.stringify(file) + ";\\nexport default component;\\n" : "export default " + JSON.stringify(name) + ";\\n", extension: ".js" }) } };`

/** An app whose fake adapter has server-only components, with server islands on. */
async function componentApp(files: Record<string, string>) {
  const app = await createApp(
    files,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", islands: true }));`,
  )
  apps.push(app)
  await app.write("node_modules/@hamur/adapter-fake/adapter.js", COMPONENT_ADAPTER)
  return app
}

const STYLED = {
  "app/components/badge.module.css": sheet("badge"),
  "app/components/note.css": sheet("note"),
  "app/components/Note.server.ts": `import styles from "./badge.module.css"; import "./note.css"; export default () => styles["sheet-badge"];`,
  "app/server-islands/cart.css": sheet("cart"),
  "app/server-islands/Cart.ts": `import "./cart.css"; export default () => "cart";`,
  "app/styles/home.css": sheet("home"),
  "app/pages/index.ts": `import Note from "../components/Note.server.ts"; import "../styles/home.css"; export default () => String(Note);`,
  "app/pages/plain.ts": `export default () => "plain";`,
}

test("a server-only component and a server island each list their stylesheets, in the order of a client build", async () => {
  const app = await componentApp(STYLED)
  const hamur = await createContext({ rootDir: app.root })
  const entries = serverStyleEntries(hamur)
  expect(entries.map(({ kind, name }) => `${kind}:${name}`)).toEqual(["component:Note", "island:Cart"])
  await preparePageStyles(hamur)
  const note = entries[0]!
  const wrapper = await Bun.file(serverComponentFile(hamur, note, "client")).text()
  const imported = [...wrapper.matchAll(/^import "([^"]+)";$/gm)].map((match) => basename(match[1]!))
  expect(imported).toHaveLength(2)
  expect(imported[0]).toStartWith("badge")
  expect(imported[1]).toBe("note.css")
  expect(await Bun.file(serverComponentFile(hamur, note, "server")).text()).not.toContain(".css")
}, 60_000)

test("the client build answers each endpoint's stylesheets in a file of its own, and ships no script for it", async () => {
  const app = await componentApp(STYLED)
  const hamur = await createContext({ rootDir: app.root })
  const { manifest } = await buildClient(hamur)
  const read = async (urls: string[] | undefined) => {
    expect(urls).toHaveLength(1)
    return Bun.file(join(app.root, ".output/public", urls![0]!)).text()
  }
  expect(Object.keys(manifest.serverStyles!.components)).toEqual(["Note"])
  expect(Object.keys(manifest.serverStyles!.islands)).toEqual(["Cart"])
  const note = await read(manifest.serverStyles!.components["Note"])
  expect(note).toContain("sheet-badge")
  expect(note).toContain("sheet-note")
  expect(await read(manifest.serverStyles!.islands["Cart"])).toContain("sheet-cart")
  const linked = await Promise.all(
    manifest.routes["index"]!.css.map((url) => Bun.file(join(app.root, ".output/public", url)).text()),
  )
  expect(linked.join("\n")).toContain("sheet-note")
  expect(manifest.routes["plain"]!.css).toEqual([])
  const files = await readdir(join(app.root, ".output/public"), { recursive: true })
  expect(files.filter((name) => /(?:component|island)-(?:Note|Cart)-\w+\.js/.test(name))).toEqual([])
  expect(manifest.chunks?.urls.filter((url) => /(?:component|island)-/.test(url))).toEqual([])
}, 60_000)

test("an app with no stylesheet in them has no serverStyles", async () => {
  const app = await componentApp({
    "app/components/Note.server.ts": `export default () => "note";`,
    "app/server-islands/Cart.ts": `export default () => "cart";`,
    "app/pages/index.ts": `import Note from "../components/Note.server.ts"; export default () => String(Note);`,
  })
  const hamur = await createContext({ rootDir: app.root })
  const { manifest } = await buildClient(hamur)
  expect(manifest.serverStyles).toBeUndefined()
}, 60_000)

test("hamur dev writes the browser module of a component again when its list changes, and reloads for a server island's", async () => {
  const app = await componentApp(STYLED)
  const hamur = await createContext({ rootDir: app.root, dev: true })
  const at = (path: string) => join(app.root, path)
  const styles = createDevPageStyles(
    hamur,
    (context, entrypoints, marks) => ({
      ...ssrBuildConfig(context, at(".hamur/dev"), [], async (file) => file, marks),
      entrypoints,
    }),
    () => {},
  )
  expect(await styles.refresh()).toBe(true)
  const [note] = serverStyleEntries(hamur)
  expect(await Bun.file(serverComponentFile(hamur, note!, "client")).text()).toContain("app/components/note.css")

  await app.write("app/components/Note.server.ts", `import "../styles/home.css"; export default () => "note";`)
  expect(await styles.refresh([at("app/components/Note.server.ts")])).toBe(true)
  const text = await Bun.file(serverComponentFile(hamur, note!, "client")).text()
  expect(text).toContain("app/styles/home.css")
  expect(text).not.toContain("note.css")

  await app.write("app/server-islands/Cart.ts", `export default () => "cart";`)
  expect(await styles.refresh([at("app/server-islands/Cart.ts")])).toBe(true)
  expect(await styles.refresh([at("app/server-islands/Cart.ts")])).toBe(false)
}, 60_000)
