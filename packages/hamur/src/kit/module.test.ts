import { afterEach, expect, spyOn, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { textOutput } from "../../../../tests/utils/cli-output.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { existsSync } from "node:fs"
import pkg from "../../package.json" with { type: "json" }
import { build as buildCommand } from "../cli/commands/build.ts"
import { info as infoCommand } from "../cli/commands/info.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { matchRouteRules } from "../shared/route-rules.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
  delete (globalThis as Record<string, unknown>).__hamurModuleLog
})

const page = { "app/pages/index.ts": `export default () => "home";` }
const log = () => ((globalThis as Record<string, unknown>).__hamurModuleLog ??= []) as unknown[]

async function app(files: Record<string, string>, config: string) {
  const created = await createApp({ ...page, ...files }, config)
  apps.push(created)
  return created
}

const recorder = (name: string) => `
import { defineModule } from "hamur/kit";
export default defineModule({
  meta: { name: ${JSON.stringify(name)}, configKey: ${JSON.stringify(name)} },
  defaults: { a: "default", b: "default", c: "default" },
  async setup(options, hamur) {
    await Promise.resolve();
    (globalThis.__hamurModuleLog ??= []).push([${JSON.stringify(name)}, options, typeof hamur.hooks.hook]);
  },
});`

test("a module whose config key is authz fails at load", async () => {
  for (const meta of ['{ name: "authz" }', '{ name: "other", configKey: "authz" }']) {
    const { root } = await app(
      { "modules/one.ts": `export default { meta: ${meta}, setup() {} };` },
      `import one from "./modules/one.ts";
export default { framework: "fake", modules: [one] };`,
    )
    await expect(createContext({ rootDir: root })).rejects.toThrow('module name "authz" is reserved by the core')
  }
})

test("modules run in order, once per name, with inline over config key over defaults; setup is awaited", async () => {
  const { root } = await app(
    {
      "modules/one.ts": recorder("one"),
      "modules/two.ts": recorder("two"),
      "node_modules/hamur-mod-pkg/package.json": `{"name":"hamur-mod-pkg","type":"module","main":"index.js"}`,
      "node_modules/hamur-mod-pkg/index.js": `export default (options) => { (globalThis.__hamurModuleLog ??= []).push(["pkg", options]); };`,
    },
    `import { defineModule } from "hamur/kit";
import one from "./modules/one.ts";
import hamurModPkg from "hamur-mod-pkg";
import two from "./modules/two.ts";
export default {
  framework: "fake",
  one: { b: "config", c: "config" },
  modules: [
    [one, { c: "inline" }],
    hamurModPkg,
    defineModule({ meta: { name: "object" }, setup() { (globalThis.__hamurModuleLog ??= []).push(["object"]); } }),
    two,
    [one, { c: "again" }],
  ],
};`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([
    ["one", { a: "default", b: "config", c: "inline" }, "function"],
    ["pkg", {}],
    ["object"],
    ["two", { a: "default", b: "default", c: "default" }, "function"],
  ])
})

test("a module default export that is not a module fails with its entry named", async () => {
  const { root } = await app(
    { "modules/bad.ts": `export default { setup: 42 };` },
    `import bad from "./modules/bad.ts";
export default { framework: "fake", modules: [bad] };`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    "Module ./modules/bad.ts must be defineModule({ ... }) or a setup function",
  )
})

test("a string in modules fails with HAMUR_E0220 and the import line; a layer's names its config", async () => {
  const { root } = await app(
    { "modules/sitemap.ts": recorder("sitemap") },
    `export default { framework: "fake", modules: [["./modules/sitemap.ts", { a: "inline" }]] };`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    diagnostic(
      "HAMUR_E0220",
      'modules[0][0] is "./modules/sitemap.ts", a string; import the module and list it: import sitemap from "./modules/sitemap.ts"',
    ),
  )
  const layered = await app(
    { "layers/base/hamur.config.ts": `export default { modules: ["@hamur/db"] };` },
    `export default { framework: "fake", extends: ["./layers/base"] };`,
  )
  await expect(createContext({ rootDir: layered.root })).rejects.toThrow(
    `layers/base/hamur.config.ts: ${diagnostic("HAMUR_E0220", 'modules[0] is "@hamur/db", a string; import the module and list it: import db from "@hamur/db"')}`,
  )
  expect(log()).toEqual([])
})

test("an imported module is shown by meta.name, else the specifier of its import; entry, file and package version come from the import", async () => {
  const { root } = await app(
    {
      ...pkgModule("hamur-mod-v", "2.3.4", `export default { setup() {} };`),
      "modules/anon.ts": `export default { setup() {} };`,
      "modules/named.ts": `export default { meta: { name: "named" }, setup() {} };`,
      "modules/reader.ts": `import { useInstalledModules } from "hamur/kit"; export default { meta: { name: "reader" }, hooks: { "modules:done": () => { (globalThis.__hamurModuleLog ??= []).push(...useInstalledModules().map((m) => [m.name, m.entry ?? null, m.file ? m.file.replaceAll("\\\\", "/").split("/").slice(-2).join("/") : null, m.version ?? null])); } } };`,
    },
    `import anon from "./modules/anon.ts";
import named from "./modules/named.ts";
import v from "hamur-mod-v";
import reader from "./modules/reader.ts";
export default { framework: "fake", modules: [anon, named, v, { setup() {} }, reader] };`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([
    ["./modules/anon.ts", "./modules/anon.ts", "modules/anon.ts", null],
    ["named", "./modules/named.ts", "modules/named.ts", null],
    ["hamur-mod-v", "hamur-mod-v", "hamur-mod-v/index.js", "2.3.4"],
    ["(inline module)", null, null, null],
    ["reader", "./modules/reader.ts", "modules/reader.ts", null],
  ])
})

test("a dependency no module lists is installed from the module its dependent gives, before the dependent", async () => {
  const { root } = await app(
    {
      ...pkgModule("hamur-mod-dep", "1.2.0", recording("dep", "defaults: { x: 0 },")),
      "modules/a.ts": `import dep from "hamur-mod-dep";\nexport default { meta: { name: "a" }, moduleDependencies: { dep: { module: dep, version: "^1.0.0", overrides: { x: 2 } } }, setup() { (globalThis.__hamurModuleLog ??= []).push(["a"]); } };`,
      "modules/host.ts": `import { getModuleVersion, hasModule } from "hamur/kit"; export default { meta: { name: "host" }, setup() { (globalThis.__hamurModuleLog ??= []).push([hasModule("dep"), hasModule("hamur-mod-dep"), getModuleVersion("dep")]); } };`,
    },
    `import a from "./modules/a.ts";
import host from "./modules/host.ts";
export default { framework: "fake", modules: [a, host] };`,
  )
  expect(await warnings(() => createContext({ rootDir: root }))).toEqual([])
  expect(log()).toEqual([["dep", { x: 2 }], ["a"], [true, true, "1.2.0"]])
})

test("a defineModule module keeps its package and version through a re-export, overrides and installModule", async () => {
  const { root } = await app(
    {
      "node_modules/acme-blob/package.json": JSON.stringify({
        name: "acme-blob",
        version: "3.1.0",
        type: "module",
        main: "index.js",
      }),
      "node_modules/acme-blob/index.js": `export { default } from "./module.js";\n`,
      "node_modules/acme-blob/module.js": `import { defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "blobby" }, setup() {} });\n`,
      "modules/reexport.ts": `export { default as blob } from "acme-blob";\n`,
      "modules/probe.ts": `import { defineModule, getModuleVersion, hasModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "probe" }, moduleDependencies: { "acme-blob": {} }, setup() { (globalThis.__hamurModuleLog ??= []).push([hasModule("acme-blob"), getModuleVersion("acme-blob")]); } });\n`,
      "modules/installer.ts": `import blob from "acme-blob";\nimport { defineModule, getModuleVersion, hasModule, installModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "installer" }, async setup() { await installModule(blob); (globalThis.__hamurModuleLog ??= []).push([hasModule("acme-blob"), getModuleVersion("acme-blob")]); } });\n`,
    },
    `import { blob } from "./modules/reexport.ts";
import probe from "./modules/probe.ts";
export default { framework: "fake", modules: [blob, probe] };`,
  )
  await createContext({ rootDir: root })
  const blob = (await import(join(root, "node_modules/acme-blob/index.js"))).default
  const probe = (await import(join(root, "modules/probe.ts"))).default
  await createContext({ rootDir: root, overrides: { modules: [blob, probe] } })
  await createContext({
    rootDir: root,
    overrides: { modules: [(await import(join(root, "modules/installer.ts"))).default] },
  })
  expect(log()).toEqual([
    [true, "3.1.0"],
    [true, "3.1.0"],
    [true, "3.1.0"],
  ])
})

test("a packaged module whose index re-exports its module file finds the version of a dependency it imports", async () => {
  const { root } = await app(
    {
      "node_modules/acme-x/package.json": JSON.stringify({
        name: "acme-x",
        version: "1.0.0",
        type: "module",
        main: "index.js",
      }),
      "node_modules/acme-x/index.js": `export { default } from "./module.js";\n`,
      "node_modules/acme-x/module.js": `import { defineModule } from "hamur/kit";\nimport y from "acme-y";\nexport default defineModule({ meta: { name: "x" }, moduleDependencies: { y: { module: y, version: "^1" } }, setup() { (globalThis.__hamurModuleLog ??= []).push("x"); } });\n`,
      "node_modules/acme-x/node_modules/acme-y/package.json": JSON.stringify({
        name: "acme-y",
        version: "1.4.0",
        type: "module",
        main: "index.js",
      }),
      "node_modules/acme-x/node_modules/acme-y/index.js": `export default { meta: { name: "y" } };`,
    },
    `import x from "acme-x";
export default { framework: "fake", modules: [x] };`,
  )
  expect(await warnings(() => createContext({ rootDir: root }))).toEqual([])
  expect(log()).toEqual(["x"])
})

test("modules.d.ts imports the module packages the app resolves, not a layer's the app cannot", async () => {
  const { root } = await app(
    {
      ...pkgModule("acme-app-mod", "1.0.0", `export default { meta: { name: "app-mod" } };`),
      "layers/base/hamur.config.ts": `import layerMod from "acme-layer-mod";\nexport default { modules: [layerMod] };\n`,
      "layers/base/node_modules/acme-layer-mod/package.json": JSON.stringify({
        name: "acme-layer-mod",
        version: "1.0.0",
        type: "module",
        main: "index.js",
      }),
      "layers/base/node_modules/acme-layer-mod/index.js": `export default { meta: { name: "layer-mod" } };`,
    },
    `import appMod from "acme-app-mod";
export default { framework: "fake", extends: ["./layers/base"], modules: [appMod] };`,
  )
  await createContext({ rootDir: root })
  expect(await Bun.file(join(root, ".hamur/types/modules.d.ts")).text()).toBe(`import type {} from "acme-app-mod";\n`)
})

test("every build hook is called at its point, in order", async () => {
  const { root } = await app(
    {
      "modules/hooks.ts": `
import { defineModule } from "hamur/kit";
const names = ["config:resolved", "modules:done", "pages:extend", "server:extend", "templates:extend", "prepare:types", "build:before", "build:client:config", "build:server:config", "build:done", "close"];
export default defineModule({
  meta: { name: "hooks" },
  setup(_options, hamur) {
    (globalThis.__hamurModuleLog ??= []).push("setup");
    for (const name of names) hamur.hooks.hook(name, (arg) => { (globalThis.__hamurModuleLog ??= []).push(name); });
  },
});`,
    },
    `import hooks from "./modules/hooks.ts";
export default { framework: "fake", modules: [hooks], hooks: { "config:resolved": () => { (globalThis.__hamurModuleLog ??= []).push("config:resolved (config)"); } } };`,
  )
  await buildCommand.run({ root, values: {}, debug: false, config: {}, out: textOutput() } as never)
  expect(log()).toEqual([
    "config:resolved (config)",
    "setup",
    "modules:done",
    "pages:extend",
    "server:extend",
    "templates:extend",
    "prepare:types",
    "build:before",
    "build:client:config",
    "build:server:config",
    "build:done",
    "close",
  ])
})

test("a module can change the options before they are frozen", async () => {
  const { root } = await app(
    {
      "modules/config.ts": `export default (options, hamur) => { hamur.options.runtimeConfig.public.fromModule = options.value; };`,
    },
    `import config from "./modules/config.ts";
export default { framework: "fake", modules: [[config, { value: 7 }]] };`,
  )
  const hamur = await createContext({ rootDir: root })
  expect(hamur.options.runtimeConfig.public.fromModule).toBe(7)
  expect(Object.isFrozen(hamur.options.runtimeConfig.public)).toBe(true)
  await build(hamur)
})

test("a module whose default export is a setup function runs once when listed twice", async () => {
  const { root } = await app(
    { "modules/fn.ts": `export default function () { (globalThis.__hamurModuleLog ??= []).push(["fn"]); }` },
    `import fn from "./modules/fn.ts";
export default { framework: "fake", modules: [fn, fn] };`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([["fn"]])
})

test("a hook a module declares in meta.hooks is known to the config's hooks; a misspelt one still warns with a suggestion", async () => {
  const { root } = await app(
    {
      "modules/feeds.ts": `import { defineModule } from "hamur/kit";
export default defineModule({ meta: { name: "feeds", hooks: ["feeds:extend"] }, async setup(_, hamur) { await hamur.hooks.callHook("feeds:extend", ["a"]); } });`,
    },
    `import feeds from "./modules/feeds.ts";
export default { framework: "fake", modules: [feeds], hooks: { "feeds:extend": (list) => void (globalThis.__hamurModuleLog ??= []).push(list), "feeds:extnd": () => {} } };`,
  )
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await createContext({ rootDir: root })
    expect(warn.mock.calls.map((call) => call.join(" "))).toEqual([
      "[hamur] " + diagnostic("HAMUR_W0195", `Unknown hook "feeds:extnd" (did you mean "feeds:extend"?)`),
    ])
    expect(log()).toEqual([["a"]])
  } finally {
    warn.mockRestore()
  }
})

test("meta.name is the config key unless meta.configKey says otherwise", async () => {
  const { root } = await app(
    {
      "modules/sitemap.ts": `import { defineModule } from "hamur/kit";
export default defineModule({ meta: { name: "sitemap" }, setup(options) { (globalThis.__hamurModuleLog ??= []).push(["sitemap", options]); } });`,
      "modules/keyed.ts": `import { defineModule } from "hamur/kit";
export default defineModule({ meta: { name: "keyed", configKey: "other" }, setup(options) { (globalThis.__hamurModuleLog ??= []).push(["keyed", options]); } });`,
      "modules/anonymous.ts": `import { defineModule } from "hamur/kit";
export default defineModule({ setup(options) { (globalThis.__hamurModuleLog ??= []).push(["anonymous", options]); } });`,
    },
    `import sitemap from "./modules/sitemap.ts";
import keyed from "./modules/keyed.ts";
import anonymous from "./modules/anonymous.ts";
export default { framework: "fake", sitemap: { hostname: "https://x.test" }, keyed: { wrong: true }, other: { right: true }, modules: [sitemap, keyed, anonymous] };`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([
    ["sitemap", { hostname: "https://x.test" }],
    ["keyed", { right: true }],
    ["anonymous", {}],
  ])
})

test("defaults may be a function of the context, called once, that the config key and inline options override", async () => {
  const { root } = await app(
    {
      "modules/dyn.ts": `import { defineModule } from "hamur/kit";
let calls = 0;
export default defineModule({
  meta: { name: "dyn" },
  defaults: async (hamur) => ({ dev: hamur.options.dev, root: hamur.options.rootDir, calls: ++calls, level: "default" }),
  setup(options) { (globalThis.__hamurModuleLog ??= []).push(["dyn", options]); },
});`,
    },
    `import dyn from "./modules/dyn.ts";
export default { framework: "fake", dyn: { level: "config" }, modules: [dyn, [dyn, { level: "inline" }]] };`,
  )
  await createContext({ rootDir: root, dev: true })
  expect(log()).toEqual([["dyn", { dev: true, root, calls: 1, level: "config" }]])
  delete (globalThis as Record<string, unknown>).__hamurModuleLog
  await createContext({ rootDir: root })
  expect((log()[0] as [string, { dev: boolean }])[1].dev).toBe(false)
})

test("hooks are registered before setup, for a module without setup too, and a deduped module registers none", async () => {
  const { root } = await app(
    {
      "modules/hooked.ts": `import { defineModule } from "hamur/kit";
const note = (name) => () => (globalThis.__hamurModuleLog ??= []).push(name);
export default defineModule({
  meta: { name: "hooked" },
  hooks: { "modules:done": note("done"), "pages:extend": [note("pages-a"), note("pages-b")] },
  setup(_options, hamur) { (globalThis.__hamurModuleLog ??= []).push("setup"); hamur.hooks.hook("modules:done", note("setup-hook")); },
});`,
      "modules/bare.ts": `import { defineModule } from "hamur/kit";
export default defineModule({ meta: { name: "bare" }, hooks: { "modules:done": () => (globalThis.__hamurModuleLog ??= []).push("bare") } });`,
    },
    `import hooked from "./modules/hooked.ts";
import bare from "./modules/bare.ts";
export default { framework: "fake", modules: [hooked, bare, hooked, bare] };`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual(["setup", "done", "setup-hook", "bare", "pages-a", "pages-b"])
})

const pkgModule = (name: string, version: string, body: string) => ({
  [`node_modules/${name}/package.json`]: JSON.stringify({ name, version, type: "module", main: "index.js" }),
  [`node_modules/${name}/index.js`]: body,
})
const recording = (name: string, extra = "") =>
  `export default { meta: { name: ${JSON.stringify(name)}, configKey: ${JSON.stringify(name)} }, ${extra} setup(options) { (globalThis.__hamurModuleLog ??= []).push([${JSON.stringify(name)}, options]); } };`

async function warnings(run: () => Promise<unknown>): Promise<string[]> {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await run()
    return warn.mock.calls.map((call) => call.join(" "))
  } finally {
    warn.mockRestore()
  }
}

test("a dependency installs once, before its dependent, with defaults under the app's options and overrides over them", async () => {
  const { root } = await app(
    {
      ...pkgModule("hamur-mod-b", "1.0.0", recording("b", "defaults: { x: 0, y: 0, z: 0 },")),
      "modules/a.ts": `export default { meta: { name: "a" }, moduleDependencies: { "hamur-mod-b": { defaults: { x: 1, y: 1 }, overrides: { z: 9 } } }, setup() { (globalThis.__hamurModuleLog ??= []).push(["a"]); } };`,
    },
    `import a from "./modules/a.ts";
import hamurModB from "hamur-mod-b";
export default { framework: "fake", b: { y: 5, z: 5 }, modules: [a, hamurModB] };`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([["b", { x: 1, y: 5, z: 9 }], ["a"]])
})

test("a listed dependency moves before its first dependent and the rest keep their order", async () => {
  const { root } = await app(
    {
      "modules/a.ts": `export default { meta: { name: "a" }, moduleDependencies: { c: {} }, setup() { (globalThis.__hamurModuleLog ??= []).push("a"); } };`,
      "modules/b.ts": `export default { meta: { name: "b" }, setup() { (globalThis.__hamurModuleLog ??= []).push("b"); } };`,
      ...pkgModule(
        "c",
        "1.0.0",
        `export default { meta: { name: "c" }, setup() { (globalThis.__hamurModuleLog ??= []).push("c"); } };`,
      ),
    },
    `import a from "./modules/a.ts";
import b from "./modules/b.ts";
import c from "c";
export default { framework: "fake", modules: [a, b, c] };`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual(["c", "a", "b"])
})

test("a missing dependency fails unless optional", async () => {
  const dependent = (optional: boolean) =>
    `export default { meta: { name: "a" }, moduleDependencies: { "hamur-mod-nope": { optional: ${optional} } }, setup() { (globalThis.__hamurModuleLog ??= []).push("a"); } };`
  const missing = await app(
    { "modules/a.ts": dependent(false) },
    `import a from "./modules/a.ts";
export default { framework: "fake", modules: [a] };`,
  )
  await expect(createContext({ rootDir: missing.root })).rejects.toThrow(
    `Module "a" needs "hamur-mod-nope"; add it to modules in hamur.config.ts`,
  )
  expect(log()).toEqual([])
  const optional = await app(
    { "modules/a.ts": dependent(true) },
    `import a from "./modules/a.ts";
export default { framework: "fake", modules: [a] };`,
  )
  await createContext({ rootDir: optional.root })
  expect(log()).toEqual(["a"])
})

test("a dependency cycle fails with the path", async () => {
  const { root } = await app(
    {
      "modules/a.ts": `export default { meta: { name: "a" }, moduleDependencies: { b: {} } };`,
      ...pkgModule("b", "1.0.0", `export default { meta: { name: "b" }, moduleDependencies: { a: {} } };`),
    },
    `import a from "./modules/a.ts";
import b from "b";
export default { framework: "fake", modules: [a, b] };`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow("Modules depend on each other: a → b → a")
})

test("a version range the dependency misses warns once per dependent; a satisfied range does not", async () => {
  const { root } = await app(
    {
      ...pkgModule("b", "1.0.0", `export default { meta: { name: "b" } };`),
      ...pkgModule("c", "2.1.0", `export default { meta: { name: "c" } };`),
      "modules/a.ts": `import b from "b";\nimport c from "c";\nexport default { meta: { name: "a" }, moduleDependencies: { b: { module: b, version: "^2.0.0" }, c: { module: c, version: "^2.0.0" } } };`,
      "modules/d.ts": `import b from "b";\nexport default { meta: { name: "d" }, moduleDependencies: { b: { module: b, version: "^2.0.0" } } };`,
    },
    `import a from "./modules/a.ts";
import d from "./modules/d.ts";
export default { framework: "fake", modules: [a, d] };`,
  )
  const lines = await warnings(() => createContext({ rootDir: root }))
  expect(lines).toEqual([
    "[hamur] " + diagnostic("HAMUR_W1234", `Module "a" needs "b" ^2.0.0; found 1.0.0`),
    "[hamur] " + diagnostic("HAMUR_W1234", `Module "d" needs "b" ^2.0.0; found 1.0.0`),
  ])
})

test("compatibility: a framework or preset miss fails the build; a hamur range miss warns", async () => {
  const withCompat = (compat: string, extra = "") =>
    app(
      { "modules/x.ts": `export default { meta: { name: "x", compatibility: ${compat} } };` },
      `import x from "./modules/x.ts";
export default { framework: "fake", ${extra} modules: [x] };`,
    )
  const framework = await withCompat(`{ frameworks: ["vue"] }`)
  await expect(createContext({ rootDir: framework.root })).rejects.toThrow(
    `Module "x" supports vue; this app uses fake`,
  )
  const preset = await withCompat(`{ presets: ["bun", "node"] }`, `preset: "cloudflare",`)
  await expect(createContext({ rootDir: preset.root })).rejects.toThrow(
    `Module "x" supports the bun, node presets; this build uses cloudflare`,
  )
  const range = await withCompat(`{ hamur: "^2.0.0" }`)
  expect(await warnings(() => createContext({ rootDir: range.root }))).toEqual([
    "[hamur] " + diagnostic("HAMUR_W1235", `Module "x" needs hamur ^2.0.0; this is ${pkg.version}`),
  ])
})

test("a compatibility miss stops the build before any setup runs", async () => {
  const { root } = await app(
    {
      "modules/first.ts": `export default { meta: { name: "first" }, setup() { (globalThis.__hamurModuleLog ??= []).push("first"); } };`,
      "modules/x.ts": `export default { meta: { name: "x", compatibility: { frameworks: ["vue"] } } };`,
    },
    `import first from "./modules/first.ts";
import x from "./modules/x.ts";
export default { framework: "fake", modules: [first, x] };`,
  )
  await expect(
    buildCommand.run({ root, values: {}, debug: false, config: {}, out: textOutput() } as never),
  ).rejects.toThrow("supports vue")
  expect(log()).toEqual([])
})

test("installModule runs a module at once, once, and a later listing does not run it again", async () => {
  const { root } = await app(
    {
      "modules/host.ts": `import { defineModule, installModule, hasModule, getModuleVersion } from "hamur/kit";
import later from "./later.ts";
export default defineModule({ meta: { name: "host" }, async setup() {
  (globalThis.__hamurModuleLog ??= []).push(["has", hasModule("later"), hasModule("nope"), getModuleVersion("later")]);
  await installModule(later, { n: 1 });
  await installModule(later, { n: 2 });
  (globalThis.__hamurModuleLog ??= []).push(["host done"]);
} });`,
      "modules/later.ts": `export default { meta: { name: "later", version: "3.2.1" }, setup(options) { (globalThis.__hamurModuleLog ??= []).push(["later", options]); } };`,
    },
    `import host from "./modules/host.ts";
import later from "./modules/later.ts";
export default { framework: "fake", modules: [host, later] };`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([["has", true, false, "3.2.1"], ["later", { n: 1 }], ["host done"]])
})

test("installModule outside setup fails once the config is frozen", async () => {
  const { root } = await app(
    {
      "modules/host.ts": `import { installModule } from "hamur/kit"; export default { meta: { name: "host" }, hooks: { "modules:done": () => installModule({ meta: { name: "z" } }) } };`,
    },
    `import host from "./modules/host.ts";
export default { framework: "fake", modules: [host] };`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    "hamur/kit: installModule() needs the config unfrozen; call it in setup",
  )
})

test("getModuleVersion reads the package version when meta has none", async () => {
  const { root } = await app(
    {
      ...pkgModule("hamur-mod-p", "4.5.6", `export default { meta: { name: "p" } };`),
      "modules/host.ts": `import { getModuleVersion } from "hamur/kit"; export default { meta: { name: "host" }, setup() { (globalThis.__hamurModuleLog ??= []).push([getModuleVersion("p"), getModuleVersion("hamur-mod-p")]); } };`,
    },
    `import hamurModP from "hamur-mod-p";
import host from "./modules/host.ts";
export default { framework: "fake", modules: [hamurModP, host] };`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([["4.5.6", "4.5.6"]])
})

test("hamur info prints each installed module as name version, in install order", async () => {
  const { root } = await app(
    {
      ...pkgModule("hamur-mod-p", "4.5.6", `export default { meta: { name: "p" } };`),
      "modules/a.ts": `import p from "hamur-mod-p";\nexport default { meta: { name: "a", version: "1.0.0" }, moduleDependencies: { "hamur-mod-p": { module: p } } };`,
      "modules/bare.ts": `export default { meta: { name: "bare" } };`,
    },
    `import a from "./modules/a.ts";
import bare from "./modules/bare.ts";
export default { framework: "fake", modules: [a, bare] };`,
  )
  const lines: string[] = []
  await infoCommand.run({
    root,
    values: {},
    debug: false,
    config: {},
    out: textOutput((line) => void lines.push(line)),
  } as never)
  expect(lines.slice(lines.indexOf("Modules:"), lines.indexOf("Layers:"))).toEqual([
    "Modules:",
    "  p 4.5.6",
    "  a 1.0.0",
    "  bare",
  ])
})

const lifecycleModule = (version: string, extra = "") =>
  'export default { meta: { name: "life", version: "' +
  version +
  '" }, ' +
  extra +
  'onInstall() { (globalThis.__hamurModuleLog ??= []).push(["install"]); }, ' +
  'onUpgrade(hamur, options, previous) { (globalThis.__hamurModuleLog ??= []).push(["upgrade", previous]); }, ' +
  'setup() { (globalThis.__hamurModuleLog ??= []).push(["setup"]); } };'
const lifecycleConfig = `import life from "./modules/life.ts";
export default { framework: "fake", modules: [life] };`
const recordPath = (root: string) => join(root, "node_modules", ".cache", "hamur", "modules.json")

test("onInstall runs once across two dev loads, before setup, and the record holds the version", async () => {
  const { root } = await app({ "modules/life.ts": lifecycleModule("1.0.0") }, lifecycleConfig)
  await createContext({ rootDir: root, dev: true })
  await createContext({ rootDir: root, dev: true })
  expect(log()).toEqual([["install"], ["setup"], ["setup"]])
  expect(await Bun.file(recordPath(root)).json()).toEqual({ life: "1.0.0" })
})

test("a meta.version bump runs onUpgrade with the old version instead of onInstall", async () => {
  const { root } = await app({ "modules/life.ts": lifecycleModule("1.0.0") }, lifecycleConfig)
  await createContext({ rootDir: root, dev: true })
  log().length = 0
  await Bun.write(join(root, "modules/life2.ts"), lifecycleModule("1.1.0"))
  await createContext({
    rootDir: root,
    dev: true,
    overrides: { modules: [(await import(join(root, "modules/life2.ts"))).default] },
  })
  expect(log()).toEqual([["upgrade", "1.0.0"], ["setup"]])
  expect(await Bun.file(recordPath(root)).json()).toEqual({ life: "1.1.0" })
})

test("deleting the record runs onInstall again", async () => {
  const { root } = await app({ "modules/life.ts": lifecycleModule("1.0.0") }, lifecycleConfig)
  await createContext({ rootDir: root, dev: true })
  await Bun.file(recordPath(root)).delete()
  await createContext({ rootDir: root, dev: true })
  expect(log()).toEqual([["install"], ["setup"], ["install"], ["setup"]])
})

test("a build calls neither hook and writes no record", async () => {
  const { root } = await app({ "modules/life.ts": lifecycleModule("1.0.0") }, lifecycleConfig)
  await createContext({ rootDir: root })
  expect(log()).toEqual([["setup"]])
  expect(existsSync(recordPath(root))).toBe(false)
})

test("a module without meta.version gets neither hook and leaves no record", async () => {
  const { root } = await app(
    {
      "modules/life.ts": `export default { meta: { name: "life" }, onInstall() { (globalThis.__hamurModuleLog ??= []).push(["install"]); } };`,
    },
    lifecycleConfig,
  )
  await createContext({ rootDir: root, dev: true })
  expect(log()).toEqual([])
  expect(existsSync(recordPath(root))).toBe(false)
})

test("a throw in onInstall stops the start with the module and hook named and writes no record", async () => {
  const { root } = await app(
    {
      "modules/life.ts": `export default { meta: { name: "life", version: "1.0.0" }, onInstall() { throw new Error("no disk"); }, setup() { (globalThis.__hamurModuleLog ??= []).push(["setup"]); } };`,
    },
    lifecycleConfig,
  )
  await expect(createContext({ rootDir: root, dev: true })).rejects.toThrow('Module "life" onInstall failed: no disk')
  expect(log()).toEqual([])
  expect(existsSync(recordPath(root))).toBe(false)
})

test("a throw in onUpgrade names onUpgrade and keeps the old record", async () => {
  const { root } = await app({ "modules/life.ts": lifecycleModule("1.0.0") }, lifecycleConfig)
  await createContext({ rootDir: root, dev: true })
  await Bun.write(
    join(root, "modules/life2.ts"),
    'export default { meta: { name: "life", version: "2.0.0" }, onUpgrade() { throw new Error("bad"); } };',
  )
  await expect(
    createContext({
      rootDir: root,
      dev: true,
      overrides: { modules: [(await import(join(root, "modules/life2.ts"))).default] },
    }),
  ).rejects.toThrow('Module "life" onUpgrade failed: bad')
  expect(await Bun.file(recordPath(root)).json()).toEqual({ life: "1.0.0" })
})

test("useInstalledModules entries carry version and duration", async () => {
  const { root } = await app(
    {
      "modules/life.ts": lifecycleModule("1.0.0"),
      "modules/reader.ts": `import { useInstalledModules } from "hamur/kit"; export default { meta: { name: "reader" }, hooks: { "modules:done": () => { (globalThis.__hamurModuleLog ??= []).push(useInstalledModules().map((m) => [m.name, m.version, typeof m.duration])); } } };`,
    },
    `import life from "./modules/life.ts";
import reader from "./modules/reader.ts";
export default { framework: "fake", modules: [life, reader] };`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([
    ["setup"],
    [
      ["life", "1.0.0", "number"],
      ["reader", undefined, "number"],
    ],
  ])
})

const numberSchema = `{ "~standard": { version: 1, vendor: "test", validate(value) { const issues = []; if (typeof value.x !== "number") issues.push({ message: "Expected number", path: ["x"] }); if (typeof value.y !== "number") issues.push({ message: "Expected number", path: [{ key: "y" }] }); return issues.length ? { issues } : { value: { ...value, doubled: value.x * 2 } }; } } }`
const schemaModule = (extra = "") =>
  `export default { meta: { name: "myModule", configKey: "myModule" }, schema: ${numberSchema}, ${extra} setup(options) { (globalThis.__hamurModuleLog ??= []).push(options); } };`
const schemaConfig = (options: string) => `import m from "./modules/m.ts";
export default { framework: "fake", modules: [m], myModule: ${options} };`

test("a schema issue fails the build naming configKey and path, and setup does not run", async () => {
  const { root } = await app({ "modules/m.ts": schemaModule() }, schemaConfig(`{ x: "a", y: 1 }`))
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    'Invalid options for module "myModule": myModule.x: Expected number',
  )
  expect(log()).toEqual([])
})

test("every schema issue is a line of the error", async () => {
  const { root } = await app({ "modules/m.ts": schemaModule() }, schemaConfig(`{ x: "a" }`))
  const error = await createContext({ rootDir: root }).catch((e: Error) => e)
  expect((error as unknown as { text: string }).text).toBe(
    'Invalid options for module "myModule": myModule.x: Expected number\nInvalid options for module "myModule": myModule.y: Expected number',
  )
})

test("the schema output reaches setup and onUpgrade, and an async validator is awaited", async () => {
  const asyncSchema = `{ "~standard": { version: 1, vendor: "test", async validate(value) { await Promise.resolve(); return { value: { ...value, x: value.x + 1 } }; } } }`
  const { root } = await app({ "modules/m.ts": schemaModule() }, schemaConfig(`{ x: 2, y: 3 }`))
  await createContext({ rootDir: root })
  expect(log()).toEqual([{ x: 2, y: 3, doubled: 4 }])
  await Bun.write(
    join(root, "modules/a.ts"),
    `export default { meta: { name: "asyncMod", configKey: "asyncMod" }, schema: ${asyncSchema}, setup(options) { (globalThis.__hamurModuleLog ??= []).push(["async", options]); } };`,
  )
  await createContext({
    rootDir: root,
    overrides: { modules: [[(await import(join(root, "modules/a.ts"))).default, { x: 1 }]] },
  })
  expect(log().at(-1)).toEqual(["async", { x: 2 }])
})

test("a module without a schema gets the merged options unchanged", async () => {
  const { root } = await app(
    {
      "modules/m.ts": `export default { meta: { name: "myModule", configKey: "myModule" }, setup(options) { (globalThis.__hamurModuleLog ??= []).push(options); } };`,
    },
    schemaConfig(`{ x: "a" }`),
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([{ x: "a" }])
})

const auditModule = (name: string) => `import { defineModule } from "hamur/kit";
export default defineModule({
  meta: { name: ${JSON.stringify(name)} },
  routeRuleKeys: {
    audit: {
      check(value, path, problems) {
        if (typeof value !== "boolean") problems.push(path + " must be a boolean (got " + JSON.stringify(value) + ")");
      },
    },
  },
  setup() {
    (globalThis.__hamurModuleLog ??= []).push(${JSON.stringify(name)});
  },
});`

const ruleKeyWarnings = (warn: { mock: { calls: unknown[][] } }) =>
  warn.mock.calls.map((call) => call.join(" ")).filter((line) => line.includes("HAMUR_W0259"))

test("a module's routeRuleKeys row checks its key in the config's routeRules and fails the build with the config's error", async () => {
  const { root } = await app(
    { "modules/audit.ts": auditModule("audit") },
    `import audit from "./modules/audit.ts";
export default { framework: "fake", modules: [audit], routeRules: { "/x": { audit: "yes" }, "/ok": { audit: true } } };`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    diagnostic(
      "HAMUR_E0018",
      'Invalid config (hamur.config.ts):\n  routeRules["/x"].audit must be a boolean (got "yes")',
    ),
  )
})

test("an unknown route rule key warns with the closest Hamur or module key, and a key no module declares is kept", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const known = await app(
      { "modules/audit.ts": auditModule("audit") },
      `import audit from "./modules/audit.ts";
export default {
  framework: "fake",
  modules: [audit],
  routeRules: { "/x": { audti: true }, "/l": [{ when: { has: [{ type: "header", key: "x-a" }] }, noindex: true }, { cach: 1 }] },
};`,
    )
    await createContext({ rootDir: known.root })
    expect(ruleKeyWarnings(warn)).toEqual([
      "[hamur] " +
        diagnostic("HAMUR_W0259", 'Unknown route rule key "audti" in routeRules["/x"] (did you mean "audit"?)'),
      "[hamur] " +
        diagnostic("HAMUR_W0259", 'Unknown route rule key "cach" in routeRules["/l"][1] (did you mean "cache"?)'),
    ])
    warn.mockClear()
    const bare = await app({}, `export default { framework: "fake", routeRules: { "/x": { audit: true } } };`)
    const hamur = await createContext({ rootDir: bare.root })
    expect(ruleKeyWarnings(warn)).toEqual([
      "[hamur] " + diagnostic("HAMUR_W0259", 'Unknown route rule key "audit" in routeRules["/x"]'),
    ])
    expect(matchRouteRules(hamur.routeRules, { path: "/x" }).rule).toEqual({ audit: true })
  } finally {
    warn.mockRestore()
  }
})

test("addRouteRules in the setup of a module installed before the owner is checked by the owner's row", async () => {
  const adds = (rules: string) => `import { addRouteRules, defineModule } from "hamur/kit";
export default defineModule({ meta: { name: "early" }, setup() { addRouteRules(${rules}); } });`
  const failing = await app(
    { "modules/early.ts": adds(`{ "/y": { audit: "yes" } }`), "modules/audit.ts": auditModule("audit") },
    `import early from "./modules/early.ts";
import audit from "./modules/audit.ts";
export default { framework: "fake", modules: [early, audit] };`,
  )
  await expect(createContext({ rootDir: failing.root })).rejects.toThrow(
    diagnostic("HAMUR_E1286", 'routeRules["/y"].audit must be a boolean (got "yes") (from addRouteRules)'),
  )
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const warning = await app(
      { "modules/early.ts": adds(`{ "/z": { audti: true } }`), "modules/audit.ts": auditModule("audit") },
      `import early from "./modules/early.ts";
import audit from "./modules/audit.ts";
export default { framework: "fake", modules: [early, audit] };`,
    )
    await createContext({ rootDir: warning.root })
    expect(ruleKeyWarnings(warn)).toEqual([
      "[hamur] hamur/kit: addRouteRules: " +
        diagnostic("HAMUR_W0259", 'Unknown route rule key "audti" in routeRules["/z"] (did you mean "audit"?)'),
    ])
  } finally {
    warn.mockRestore()
  }
})

test("routeRuleKeys fail the build before any setup: a key Hamur owns, a key two modules declare, a name that is not camelCase, a row that is not an object", async () => {
  const declaring = (name: string, keys: string) => `import { defineModule } from "hamur/kit";
export default defineModule({
  meta: { name: ${JSON.stringify(name)} },
  routeRuleKeys: ${keys},
  setup() { (globalThis.__hamurModuleLog ??= []).push(${JSON.stringify(name)}); },
});`
  for (const [files, message] of [
    [
      { "modules/a.ts": declaring("audit", "{ cache: {} }") },
      diagnostic("HAMUR_E1362", 'Module "audit" declares route rule key "cache", which Hamur owns'),
    ],
    [
      { "modules/a.ts": declaring("audit", "{ appMiddleware: {} }") },
      diagnostic("HAMUR_E1362", 'Module "audit" declares route rule key "appMiddleware", which Hamur owns'),
    ],
    [
      { "modules/a.ts": auditModule("audit"), "modules/b.ts": auditModule("logs") },
      diagnostic("HAMUR_E1363", 'Route rule key "audit" is declared by modules "audit" and "logs"'),
    ],
    [
      { "modules/a.ts": declaring("audit", '{ "audit-log": {} }') },
      diagnostic("HAMUR_E1364", 'Module "audit" declares route rule key "audit-log"; a rule key is a camelCase name'),
    ],
    [
      { "modules/a.ts": declaring("audit", "{ audit: 3 }") },
      diagnostic(
        "HAMUR_E1365",
        'Module "audit" routeRuleKeys.audit must be an object with an optional check function (got 3)',
      ),
    ],
  ] as const) {
    const second = "modules/b.ts" in files
    const { root } = await app(
      files,
      `import a from "./modules/a.ts";
${second ? 'import b from "./modules/b.ts";\n' : ""}export default { framework: "fake", modules: [a${second ? ", b" : ""}] };`,
    )
    await expect(createContext({ rootDir: root })).rejects.toThrow(message)
    expect(log()).toEqual([])
  }
})

test("an unknown key in a page's meta.rules warns naming the page", async () => {
  const { root } = await app(
    { "app/pages/x.ts": `export const meta = { rules: { cach: 60 } };\nexport default () => "x";` },
    `export default { framework: "fake" };`,
  )
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await createContext({ rootDir: root })
    expect(ruleKeyWarnings(warn)).toContain(
      "[hamur] " +
        diagnostic(
          "HAMUR_W0259",
          'Unknown route rule key "cach" in routeRules["/x"] (did you mean "cache"?) (from meta.rules of app/pages/x.ts)',
        ),
    )
  } finally {
    warn.mockRestore()
  }
})
