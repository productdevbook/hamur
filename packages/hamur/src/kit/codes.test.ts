import { afterEach, expect, test } from "bun:test"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "../build/build.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import { kitState } from "./context.ts"
import * as kit from "./index.ts"
import { modulesToJson } from "./module.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const page = { "app/pages/index.ts": `export default () => "home";` }

async function codeOf(run: () => unknown): Promise<string | undefined> {
  try {
    await run()
  } catch (error) {
    return (error as { code?: string }).code
  }
  return undefined
}

async function inModule(
  setup: (hamur: HamurContext) => void | Promise<void>,
  { dev = false, files = {}, preset }: { dev?: boolean; files?: Record<string, string>; preset?: string } = {},
): Promise<string | undefined> {
  const app = await createApp({ ...page, ...files })
  apps.push(app)
  const module = kit.defineModule({ meta: { name: "test" }, setup: (_options, hamur) => setup(hamur) })
  return codeOf(() =>
    createContext({ rootDir: app.root, dev, overrides: { modules: [module], ...(preset ? { preset } : {}) } }),
  )
}

async function withConfig(files: Record<string, string>, config: string, dev = false): Promise<string | undefined> {
  const app = await createApp({ ...page, ...files }, config)
  apps.push(app)
  return codeOf(() => createContext({ rootDir: app.root, dev }))
}

const pkgModule = (name: string, body: string) => ({
  [`node_modules/${name}/package.json`]: JSON.stringify({ name, version: "1.0.0", type: "module", main: "index.js" }),
  [`node_modules/${name}/index.js`]: body,
})

test("the context functions say when they are called out of place", async () => {
  expect(await codeOf(() => kit.useHamur())).toBe("HAMUR_E1267")
  expect(
    await inModule((hamur) => void hamur.hooks.hook("ready", () => kit.addRouteRules({ "/late": { noindex: true } }))),
  ).toBe("HAMUR_E1268")
  expect(await inModule((hamur) => void hamur.hooks.hook("modules:done", () => kit.updateRuntimeConfig({})))).toBe(
    "HAMUR_E1270",
  )
  expect(await inModule(() => kit.resetDevRuntimeConfig(), { dev: true })).toBe("HAMUR_E1271")
})

test("a public file emitted after the files were written, twice with other bytes, or from two sources", async () => {
  const app = await createApp({ ...page, "extra/a.txt": "dir" })
  apps.push(app)
  const module = kit.defineModule({
    meta: { name: "files" },
    setup(_options, hamur) {
      kit.addPublicAssets({ dir: "extra" })
      kit.emitPublicAsset("/a.txt", "emitted")
    },
  })
  const hamur = await createContext({ rootDir: app.root, overrides: { preset: "static", modules: [module] } })
  expect(await codeOf(() => build(hamur))).toBe("HAMUR_E1284")
  const clean = await createApp(page)
  apps.push(clean)
  const late = await createContext({
    rootDir: clean.root,
    overrides: {
      preset: "static",
      modules: [
        kit.defineModule({
          meta: { name: "late" },
          setup: (_options, context) => void context.hooks.hook("close", () => kit.emitPublicAsset("/late.txt", "x")),
        }),
      ],
    },
  })
  await build(late)
  expect(await codeOf(() => late.hooks.callHook("close"))).toBe("HAMUR_E1269")
  expect(
    await inModule(() => {
      kit.emitPublicAsset("/a.txt", "x")
      kit.emitPublicAsset("/a.txt", "y")
    }),
  ).toBe("HAMUR_E1283")
})

test("names, paths and options of a kit call are checked", async () => {
  expect(await inModule(() => kit.addTool({ src: "/a.ts", name: "bad name" }))).toBe("HAMUR_E1272")
  expect(await inModule(() => kit.addTransform({ name: "hamur:x", transform: () => undefined }))).toBe("HAMUR_E1273")
  expect(
    await inModule(() => {
      kit.addTransform({ name: "t", transform: () => undefined })
      kit.addTransform({ name: "t", transform: () => undefined })
    }),
  ).toBe("HAMUR_E1274")
  expect(await inModule(() => kit.addTool({ src: "a.ts" }))).toBe("HAMUR_E1275")
  expect(await inModule(() => kit.setLogSink("./sink.ts"))).toBe("HAMUR_E1276")
  expect(await inModule(() => kit.addPublicAssets({ dir: "missing" }))).toBe("HAMUR_E1278")
  expect(await inModule(() => kit.addPublicAssets({ dir: ".", baseURL: "/x" }))).toBe("HAMUR_E1279")
  expect(await inModule(() => kit.addAdapter({ name: "react", from: "/react.js" }))).toBe("HAMUR_E1280")
  expect(await inModule(() => kit.addRouteMiddleware({ path: "/a.ts" } as never))).toBe("HAMUR_E1281")
  expect(await inModule(() => void kit.addAppPlugin({ src: "/p.ts", mode: "server", islands: {} }))).toBe("HAMUR_E1367")
  expect(await inModule(() => void kit.addAppPlugin({ src: "/p.ts", islands: { links: 1 } as never }))).toBe(
    "HAMUR_E1279",
  )
  const anonymous = await createApp(page)
  apps.push(anonymous)
  expect(
    await codeOf(() =>
      createContext({
        rootDir: anonymous.root,
        overrides: { modules: [kit.defineModule({ setup: () => kit.addServer("/door.ts") })] },
      }),
    ),
  ).toBe("HAMUR_E1299")
  expect(await inModule(() => kit.setGlobalHead({ titleTemplate: (title: string) => title } as never))).toBe(
    "HAMUR_E1285",
  )
  expect(await inModule(() => kit.addRouteRules({ "/plain": { originCheck: true } as never }))).toBe("HAMUR_E1286")
})

test("an entry that cannot be resolved, a sink that is not a log sink and a setting set twice", async () => {
  expect(await codeOf(() => kit.createResolver(import.meta.url).resolvePath("hamur-no-such-package"))).toBe(
    "HAMUR_E1277",
  )
  expect(
    await inModule(() => {
      kit.setLogSink("/a.ts")
      kit.setLogSink("/b.ts")
    }),
  ).toBe("HAMUR_E1282")
  const app = await createApp({ ...page, "logs/sink.ts": `export default 1;` })
  apps.push(app)
  const module = kit.defineModule({
    meta: { name: "sink" },
    setup: () => kit.setLogSink(`${app.root}/logs/sink.ts`),
  })
  expect(await codeOf(() => createContext({ rootDir: app.root, overrides: { modules: [module] } }))).toBe("HAMUR_E1297")
})

test("a route key that holds an entry list which replaces another rule", async () => {
  const app = await createApp(page)
  apps.push(app)
  const list = [{ when: { has: [{ type: "cookie" as const, key: "a" }] }, headers: { a: "1" } }]
  const module = kit.defineModule({
    meta: { name: "rules" },
    setup: () => kit.addRouteRules({ "/y": { basicAuth: { username: "u", password: "p" } } }),
  })
  expect(
    await codeOf(() =>
      createContext({ rootDir: app.root, overrides: { routeRules: { "/y": list } as never, modules: [module] } }),
    ),
  ).toBe("HAMUR_E1287")
})

test("dev events and runtime config edits are checked", async () => {
  expect(await inModule(() => kit.useDevChannel().send("bad", 1), { dev: true })).toBe("HAMUR_E1288")
  expect(await inModule(() => kit.setDevRuntimeConfig("public.__proto__.x", 1), { dev: true })).toBe("HAMUR_E1289")
})

test("a highlight language whose tokens do not join to the code", async () => {
  let tokenize: ((code: string) => unknown) | undefined
  await inModule((hamur) => {
    kit.addHighlightLanguage({ name: "lang", tokenize: () => [[{ kind: undefined, text: "x" }]] })
    tokenize = kitState(hamur).highlightLanguages[0]!.tokenize
  })
  expect(await codeOf(() => tokenize!("abc"))).toBe("HAMUR_E1298")
})

test("a modules entry that is not a module, or that no file exports", async () => {
  expect(
    await withConfig(
      { "modules/bad.ts": `export default { setup: 42 };` },
      `import bad from "./modules/bad.ts";
export default { framework: "fake", modules: [bad] };`,
    ),
  ).toBe("HAMUR_E1290")
  expect(await codeOf(() => modulesToJson([{ setup() {} }]))).toBe("HAMUR_E1291")
})

test("a module's dependency, compatibility, install and options are checked", async () => {
  expect(
    await withConfig(
      { "modules/a.ts": `export default { meta: { name: "a" }, moduleDependencies: { "hamur-mod-nope": {} } };` },
      `import a from "./modules/a.ts";
export default { framework: "fake", modules: [a] };`,
    ),
  ).toBe("HAMUR_E1292")
  expect(
    await withConfig(
      {
        "modules/a.ts": `export default { meta: { name: "a" }, moduleDependencies: { b: {} } };`,
        ...pkgModule("b", `export default { meta: { name: "b" }, moduleDependencies: { a: {} } };`),
      },
      `import a from "./modules/a.ts";
import b from "b";
export default { framework: "fake", modules: [a, b] };`,
    ),
  ).toBe("HAMUR_E1293")
  expect(
    await withConfig(
      { "modules/x.ts": `export default { meta: { name: "x", compatibility: { frameworks: ["vue"] } } };` },
      `import x from "./modules/x.ts";
export default { framework: "fake", modules: [x] };`,
    ),
  ).toBe("HAMUR_E1294")
  expect(
    await withConfig(
      {
        "modules/life.ts": `export default { meta: { name: "life", version: "1.0.0" }, onInstall() { throw new Error("no disk"); } };`,
      },
      `import life from "./modules/life.ts";
export default { framework: "fake", modules: [life] };`,
      true,
    ),
  ).toBe("HAMUR_E1295")
  expect(
    await withConfig(
      {
        "modules/m.ts": `export default { meta: { name: "myModule", configKey: "myModule" }, schema: { "~standard": { version: 1, vendor: "test", validate() { return { issues: [{ message: "Expected number", path: ["x"] }] }; } } }, setup() {} };`,
      },
      `import m from "./modules/m.ts";
export default { framework: "fake", modules: [m], myModule: { x: "a" } };`,
    ),
  ).toBe("HAMUR_E1296")
})
