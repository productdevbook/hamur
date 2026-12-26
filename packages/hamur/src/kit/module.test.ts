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

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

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

const mod = (definition: string) =>
  `import { defineModule } from "hamur/kit";\nexport default defineModule(${definition});\n`

const recorder = (name: string) => `
import { defineModule } from "hamur/kit";
export default defineModule({
  meta: { name: ${JSON.stringify(name)} },
  defaults: { a: "default", b: "default", c: "default" },
  async setup(options, hamur) {
    await Promise.resolve();
    (globalThis.__hamurModuleLog ??= []).push([${JSON.stringify(name)}, options, typeof hamur.hooks.hook]);
  },
});`

test("a module named authz fails at load", async () => {
  const { root } = await app(
    { "modules/one.ts": mod(`{ meta: { name: "authz" }, setup() {} }`) },
    `import one from "./modules/one.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [one()] }));`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow('module name "authz" is reserved by the core')
})

test("modules run in install order, once per module, with the options of every use over defaults; setup is awaited", async () => {
  const { root } = await app(
    {
      "modules/one.ts": recorder("one"),
      "modules/two.ts": recorder("two"),
      "node_modules/hamur-mod-pkg/package.json": `{"name":"hamur-mod-pkg","type":"module","main":"index.js"}`,
      "node_modules/hamur-mod-pkg/index.js": mod(
        `{ setup(options) { (globalThis.__hamurModuleLog ??= []).push(["pkg", options]); } }`,
      ),
    },
    `import { defineModule } from "hamur/kit";
import one from "./modules/one.ts";
import hamurModPkg from "hamur-mod-pkg";
import two from "./modules/two.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  use: [
    one({ c: "inline" }),
    hamurModPkg(),
    defineModule({ meta: { name: "object" }, setup() { (globalThis.__hamurModuleLog ??= []).push(["object"]); } })(),
    two(),
    one({ b: "again", c: "again" }),
  ],
}));`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([
    ["one", { a: "default", b: "again", c: "inline" }, "function"],
    ["pkg", {}],
    ["object"],
    ["two", { a: "default", b: "default", c: "default" }, "function"],
  ])
})

test("an entry of use that is not a use of a module fails with its import named", async () => {
  const object = await app(
    { "modules/bad.ts": `export default { setup: 42 };` },
    `import bad from "./modules/bad.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [bad] }));`,
  )
  await expect(createContext({ rootDir: object.root })).rejects.toThrow(
    diagnostic(
      "HAMUR_E1290",
      "Module ./modules/bad.ts is an object, not a use; call a module made by defineModule({ … })",
    ),
  )
  const fn = await app(
    { "modules/fn.ts": `export default function () {}` },
    `import fn from "./modules/fn.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [fn] }));`,
  )
  await expect(createContext({ rootDir: fn.root })).rejects.toThrow(
    diagnostic(
      "HAMUR_E1290",
      "Module ./modules/fn.ts is a function; wrap it in defineModule({ setup }) and call the module",
    ),
  )
})

test("an imported module is shown by meta.name, else the specifier of its import; entry, file and package version come from the import", async () => {
  const { root } = await app(
    {
      ...pkgModule("hamur-mod-v", "2.3.4", mod("{ setup() {} }")),
      "modules/anon.ts": mod("{ setup() {} }"),
      "modules/named.ts": mod(`{ meta: { name: "named" }, setup() {} }`),
      "modules/reader.ts": mod(
        `{ meta: { name: "reader" }, hooks: { "modules:done": async () => { const { useInstalledModules } = await import("hamur/kit"); (globalThis.__hamurModuleLog ??= []).push(...useInstalledModules().map((m) => [m.name, m.entry ?? null, m.file ? m.file.replaceAll("\\\\", "/").split("/").slice(-2).join("/") : null, m.version ?? null, "configKey" in m])); } } }`,
      ),
    },
    `import { defineModule } from "hamur/kit";
import anon from "./modules/anon.ts";
import named from "./modules/named.ts";
import v from "hamur-mod-v";
import reader from "./modules/reader.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [anon(), named(), v(), defineModule({ setup() {} })(), reader()] }));`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([
    ["./modules/anon.ts", "./modules/anon.ts", "modules/anon.ts", null, false],
    ["named", "./modules/named.ts", "modules/named.ts", null, false],
    ["hamur-mod-v", "hamur-mod-v", "hamur-mod-v/index.js", "2.3.4", false],
    ["(inline module)", null, expect.stringMatching(/^hamur-app-[^/]+\/hamur\.config\.ts$/), null, false],
    ["reader", "./modules/reader.ts", "modules/reader.ts", null, false],
  ])
})

test("a module's own use installs before it, with its options under the app's, and hasModule and getModuleVersion see it", async () => {
  const { root } = await app(
    {
      ...pkgModule("hamur-mod-dep", "1.2.0", recording("dep", "defaults: { x: 0, y: 0 },")),
      "modules/a.ts": `import { defineModule } from "hamur/kit";
import dep from "hamur-mod-dep";
export default defineModule({ meta: { name: "a" }, use: [dep({ x: 2, y: 2 })], setup() { (globalThis.__hamurModuleLog ??= []).push(["a"]); } });`,
      "modules/host.ts": mod(
        `{ meta: { name: "host" }, async setup() { const { getModuleVersion, hasModule } = await import("hamur/kit"); (globalThis.__hamurModuleLog ??= []).push([hasModule("dep"), hasModule("hamur-mod-dep"), getModuleVersion("dep")]); } }`,
      ),
    },
    `import a from "./modules/a.ts";
import dep from "hamur-mod-dep";
import host from "./modules/host.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [a(), host(), dep({ y: 5 })] }));`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([["dep", { x: 2, y: 5 }], ["a"], [true, true, "1.2.0"]])
})

test("a listed module that another uses moves before its first dependent and the rest keep their order", async () => {
  const { root } = await app(
    {
      "modules/a.ts": `import { defineModule } from "hamur/kit";
import c from "c";
export default defineModule({ meta: { name: "a" }, use: [c()], setup() { (globalThis.__hamurModuleLog ??= []).push("a"); } });`,
      "modules/b.ts": mod(`{ meta: { name: "b" }, setup() { (globalThis.__hamurModuleLog ??= []).push("b"); } }`),
      ...pkgModule(
        "c",
        "1.0.0",
        mod(`{ meta: { name: "c" }, setup() { (globalThis.__hamurModuleLog ??= []).push("c"); } }`),
      ),
    },
    `import a from "./modules/a.ts";
import b from "./modules/b.ts";
import c from "c";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [a(), b(), c()] }));`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual(["c", "a", "b"])
})

test("a defineModule module keeps its package and version through a re-export, overrides and installModule", async () => {
  const files = {
    "node_modules/acme-blob/package.json": JSON.stringify({
      name: "acme-blob",
      version: "3.1.0",
      type: "module",
      main: "index.js",
    }),
    "node_modules/acme-blob/index.js": `export { default } from "./module.js";\n`,
    "node_modules/acme-blob/module.js": mod(`{ meta: { name: "blobby" }, setup() {} }`),
    "modules/reexport.ts": `export { default as blob } from "acme-blob";\n`,
    "modules/probe.ts": `import { defineModule, getModuleVersion, hasModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "probe" }, setup() { (globalThis.__hamurModuleLog ??= []).push([hasModule("acme-blob"), getModuleVersion("acme-blob")]); } });\n`,
    "modules/installer.ts": `import blob from "acme-blob";\nimport { defineModule, getModuleVersion, hasModule, installModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "installer" }, async setup() { await installModule(blob()); (globalThis.__hamurModuleLog ??= []).push([hasModule("acme-blob"), getModuleVersion("acme-blob")]); } });\n`,
  }
  const { root } = await app(
    files,
    `import { blob } from "./modules/reexport.ts";
import probe from "./modules/probe.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [blob(), probe()] }));`,
  )
  await createContext({ rootDir: root })
  const blob = (await import(join(root, "node_modules/acme-blob/index.js"))).default
  const probe = (await import(join(root, "modules/probe.ts"))).default
  await createContext({ rootDir: root, overrides: { use: [blob(), probe()] } })
  const installing = await app(
    files,
    `import installer from "./modules/installer.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [installer()] }));`,
  )
  await createContext({ rootDir: installing.root })
  expect(log()).toEqual([
    [true, "3.1.0"],
    [true, "3.1.0"],
    [true, "3.1.0"],
  ])
})

test("a packaged module's own use reads the version of the package it imports", async () => {
  const { root } = await app(
    {
      "node_modules/acme-x/package.json": JSON.stringify({
        name: "acme-x",
        version: "1.0.0",
        type: "module",
        main: "index.js",
      }),
      "node_modules/acme-x/index.js": `export { default } from "./module.js";\n`,
      "node_modules/acme-x/module.js": `import { defineModule, getModuleVersion } from "hamur/kit";\nimport y from "acme-y";\nexport default defineModule({ meta: { name: "x" }, use: [y()], setup() { (globalThis.__hamurModuleLog ??= []).push(["x", getModuleVersion("y")]); } });\n`,
      "node_modules/acme-x/node_modules/acme-y/package.json": JSON.stringify({
        name: "acme-y",
        version: "1.4.0",
        type: "module",
        main: "index.js",
      }),
      "node_modules/acme-x/node_modules/acme-y/index.js": mod(`{ meta: { name: "y" } }`),
    },
    `import x from "acme-x";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [x()] }));`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([["x", "1.4.0"]])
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
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [hooks()], hooks: { "config:resolved": () => { (globalThis.__hamurModuleLog ??= []).push("config:resolved (config)"); } } }));`,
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
      "modules/config.ts": mod(
        `{ meta: { name: "config" }, setup(options, hamur) { hamur.options.runtimeConfig.public.fromModule = options.value; } }`,
      ),
    },
    `import config from "./modules/config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [config({ value: 7 })] }));`,
  )
  const hamur = await createContext({ rootDir: root })
  expect(hamur.options.runtimeConfig.public.fromModule).toBe(7)
  expect(Object.isFrozen(hamur.options.runtimeConfig.public)).toBe(true)
  await build(hamur)
})

test("a module used twice runs once", async () => {
  const { root } = await app(
    { "modules/fn.ts": mod(`{ setup() { (globalThis.__hamurModuleLog ??= []).push(["fn"]); } }`) },
    `import fn from "./modules/fn.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [fn(), fn()] }));`,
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
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [feeds()], hooks: { "feeds:extend": (list) => void (globalThis.__hamurModuleLog ??= []).push(list), "feeds:extnd": () => {} } }));`,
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

test("a module's options come from its uses only, with or without meta.name", async () => {
  const { root } = await app(
    {
      "modules/sitemap.ts": `import { defineModule } from "hamur/kit";
export default defineModule({ meta: { name: "sitemap" }, setup(options) { (globalThis.__hamurModuleLog ??= []).push(["sitemap", options]); } });`,
      "modules/anonymous.ts": `import { defineModule } from "hamur/kit";
export default defineModule({ setup(options) { (globalThis.__hamurModuleLog ??= []).push(["anonymous", options]); } });`,
    },
    `import sitemap from "./modules/sitemap.ts";
import anonymous from "./modules/anonymous.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [sitemap({ hostname: "https://x.test" }), anonymous()] }));`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([
    ["sitemap", { hostname: "https://x.test" }],
    ["anonymous", {}],
  ])
})

test("defaults may be a function of the context, called once, that the uses' options override", async () => {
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
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [dyn({ level: "first" }), dyn({ level: "second" })] }));`,
  )
  await createContext({ rootDir: root, dev: true })
  expect(log()).toEqual([["dyn", { dev: true, root, calls: 1, level: "first" }]])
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
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [hooked(), bare(), hooked(), bare()] }));`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual(["setup", "done", "setup-hook", "bare", "pages-a", "pages-b"])
})

const pkgModule = (name: string, version: string, body: string) => ({
  [`node_modules/${name}/package.json`]: JSON.stringify({ name, version, type: "module", main: "index.js" }),
  [`node_modules/${name}/index.js`]: body,
})
const recording = (name: string, extra = "") =>
  mod(
    `{ meta: { name: ${JSON.stringify(name)} }, ${extra} setup(options) { (globalThis.__hamurModuleLog ??= []).push([${JSON.stringify(name)}, options]); } }`,
  )

async function warnings(run: () => Promise<unknown>): Promise<string[]> {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await run()
    return warn.mock.calls.map((call) => call.join(" "))
  } finally {
    warn.mockRestore()
  }
}

test("compatibility: a framework or preset miss fails the build; a hamur range miss warns", async () => {
  const withCompat = (compat: string, extra = "") =>
    app(
      { "modules/x.ts": mod(`{ meta: { name: "x", compatibility: ${compat} } }`) },
      `import x from "./modules/x.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ${extra} use: [x()] }));`,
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
      "modules/first.ts": mod(
        `{ meta: { name: "first" }, setup() { (globalThis.__hamurModuleLog ??= []).push("first"); } }`,
      ),
      "modules/x.ts": mod(`{ meta: { name: "x", compatibility: { frameworks: ["vue"] } } }`),
    },
    `import first from "./modules/first.ts";
import x from "./modules/x.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [first(), x()] }));`,
  )
  await expect(
    buildCommand.run({ root, values: {}, debug: false, config: {}, out: textOutput() } as never),
  ).rejects.toThrow("supports vue")
  expect(log()).toEqual([])
})

test("installModule runs a module outside the tree at once, once; a module of the tree runs at its own place", async () => {
  const { root } = await app(
    {
      "modules/host.ts": `import { defineModule, installModule, hasModule, getModuleVersion } from "hamur/kit";
import later from "./later.ts";
import extra from "./extra.ts";
export default defineModule({ meta: { name: "host" }, async setup() {
  (globalThis.__hamurModuleLog ??= []).push(["has", hasModule("later"), hasModule("extra"), getModuleVersion("later")]);
  await installModule(extra({ n: 1 }));
  await installModule(extra({ n: 2 }));
  await installModule(later({ n: 3 }));
  (globalThis.__hamurModuleLog ??= []).push(["host done", hasModule("extra")]);
} });`,
      "modules/later.ts": mod(
        `{ meta: { name: "later", version: "3.2.1" }, setup(options) { (globalThis.__hamurModuleLog ??= []).push(["later", options]); } }`,
      ),
      "modules/extra.ts": mod(
        `{ meta: { name: "extra" }, setup(options) { (globalThis.__hamurModuleLog ??= []).push(["extra", options]); } }`,
      ),
    },
    `import host from "./modules/host.ts";
import later from "./modules/later.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [host(), later()] }));`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([
    ["has", true, false, "3.2.1"],
    ["extra", { n: 1 }],
    ["host done", true],
    ["later", {}],
  ])
})

test("a module keeps its name after installModule, and its duration counts its defaults", async () => {
  const { root } = await app(
    {
      "modules/host/door.ts": `export {};\n`,
      "modules/host.ts": `import { addServer, defineModule, installModule } from "hamur/kit";
import extra from "./extra.ts";
export default defineModule({
  meta: { name: "host" },
  async defaults() { await Bun.sleep(30); return {}; },
  async setup() {
    await installModule(extra());
    addServer(new URL("./host/door.ts", import.meta.url).pathname);
  },
});\n`,
      "modules/extra.ts": mod(`{ meta: { name: "extra" }, setup() {} }`),
      "modules/last.ts": `import { defineModule, useInstalledModules } from "hamur/kit";
export default defineModule({ meta: { name: "last" }, setup() {
  (globalThis.__hamurModuleLog ??= []).push(useInstalledModules().find((module) => module.name === "host").duration >= 25);
} });\n`,
    },
    `import host from "./modules/host.ts";
import last from "./modules/last.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [host(), last()] }));`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([true])
})

test("installModule given a module, not a use of one, fails with the call to write", async () => {
  const { root } = await app(
    {
      "modules/host.ts": `import { defineModule, installModule } from "hamur/kit";
import later from "./later.ts";
export default defineModule({ meta: { name: "host" }, async setup() { await installModule(later); } });`,
      "modules/later.ts": mod(`{ meta: { name: "later" } }`),
    },
    `import host from "./modules/host.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [host()] }));`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    diagnostic(
      "HAMUR_E1485",
      "installModule(later): later is a module, not a use of one; call it: installModule(later())",
    ),
  )
})

test("installModule outside setup fails once the config is frozen", async () => {
  const { root } = await app(
    {
      "modules/host.ts": `import { defineModule, installModule } from "hamur/kit";
export default defineModule({ meta: { name: "host" }, hooks: { "modules:done": () => installModule(defineModule({ meta: { name: "z" } })()) } });`,
    },
    `import host from "./modules/host.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [host()] }));`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    "hamur/kit: installModule() needs the config unfrozen; call it in setup",
  )
})

test("getModuleVersion reads the package version when meta has none", async () => {
  const { root } = await app(
    {
      ...pkgModule("hamur-mod-p", "4.5.6", mod(`{ meta: { name: "p" } }`)),
      "modules/host.ts": `import { defineModule, getModuleVersion } from "hamur/kit"; export default defineModule({ meta: { name: "host" }, setup() { (globalThis.__hamurModuleLog ??= []).push([getModuleVersion("p"), getModuleVersion("hamur-mod-p")]); } });`,
    },
    `import hamurModP from "hamur-mod-p";
import host from "./modules/host.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [hamurModP(), host()] }));`,
  )
  await createContext({ rootDir: root })
  expect(log()).toEqual([["4.5.6", "4.5.6"]])
})

test("hamur info prints each installed module as name version, in install order", async () => {
  const { root } = await app(
    {
      ...pkgModule("hamur-mod-p", "4.5.6", mod(`{ meta: { name: "p" } }`)),
      "modules/a.ts": `import { defineModule } from "hamur/kit";\nimport p from "hamur-mod-p";\nexport default defineModule({ meta: { name: "a", version: "1.0.0" }, use: [p()] });`,
      "modules/bare.ts": mod(`{ meta: { name: "bare" } }`),
    },
    `import a from "./modules/a.ts";
import bare from "./modules/bare.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [a(), bare()] }));`,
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
  mod(
    '{ meta: { name: "life", version: "' +
      version +
      '" }, ' +
      extra +
      'onInstall() { (globalThis.__hamurModuleLog ??= []).push(["install"]); }, ' +
      'onUpgrade(hamur, options, previous) { (globalThis.__hamurModuleLog ??= []).push(["upgrade", previous]); }, ' +
      'setup() { (globalThis.__hamurModuleLog ??= []).push(["setup"]); } }',
  )
const lifecycleConfig = `import life from "./modules/life.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [life()] }));`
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
    overrides: { use: [(await import(join(root, "modules/life2.ts"))).default()] },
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
      "modules/life.ts": mod(
        `{ meta: { name: "life" }, onInstall() { (globalThis.__hamurModuleLog ??= []).push(["install"]); } }`,
      ),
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
      "modules/life.ts": mod(
        `{ meta: { name: "life", version: "1.0.0" }, onInstall() { throw new Error("no disk"); }, setup() { (globalThis.__hamurModuleLog ??= []).push(["setup"]); } }`,
      ),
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
    mod('{ meta: { name: "life", version: "2.0.0" }, onUpgrade() { throw new Error("bad"); } }'),
  )
  await expect(
    createContext({
      rootDir: root,
      dev: true,
      overrides: { use: [(await import(join(root, "modules/life2.ts"))).default()] },
    }),
  ).rejects.toThrow('Module "life" onUpgrade failed: bad')
  expect(await Bun.file(recordPath(root)).json()).toEqual({ life: "1.0.0" })
})

test("useInstalledModules entries carry version and duration", async () => {
  const { root } = await app(
    {
      "modules/life.ts": lifecycleModule("1.0.0"),
      "modules/reader.ts": `import { defineModule, useInstalledModules } from "hamur/kit"; export default defineModule({ meta: { name: "reader" }, hooks: { "modules:done": () => { (globalThis.__hamurModuleLog ??= []).push(useInstalledModules().map((m) => [m.name, m.version, typeof m.duration])); } } });`,
    },
    `import life from "./modules/life.ts";
import reader from "./modules/reader.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [life(), reader()] }));`,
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
  mod(
    `{ meta: { name: "myModule" }, schema: ${numberSchema}, ${extra} setup(options) { (globalThis.__hamurModuleLog ??= []).push(options); } }`,
  )
const schemaConfig = (options: string) => `import m from "./modules/m.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [m(${options})] }));`

test("a schema issue fails the build naming the module, the file of its options and the path, and setup does not run", async () => {
  const { root } = await app({ "modules/m.ts": schemaModule() }, schemaConfig(`{ x: "a", y: 1 }`))
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    'Invalid options for module "myModule" (hamur.config.ts): myModule.x: Expected number',
  )
  expect(log()).toEqual([])
})

test("every schema issue is a line of the error", async () => {
  const { root } = await app({ "modules/m.ts": schemaModule() }, schemaConfig(`{ x: "a" }`))
  const error = await createContext({ rootDir: root }).catch((e: Error) => e)
  expect((error as unknown as { text: string }).text).toBe(
    'Invalid options for module "myModule" (hamur.config.ts): myModule.x: Expected number\nInvalid options for module "myModule" (hamur.config.ts): myModule.y: Expected number',
  )
})

test("a schema issue in options a module gives names each file the options came from, in merge order", async () => {
  const { root } = await app(
    {
      "modules/m.ts": schemaModule(),
      "modules/feed.ts": `import { defineModule } from "hamur/kit";\nimport m from "./m.ts";\nexport default defineModule({ meta: { name: "feed" }, use: [m({ x: "b", y: 1 })] });`,
    },
    `import m from "./modules/m.ts";
import feed from "./modules/feed.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [feed(), m({ y: 2 })] }));`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    'Invalid options for module "myModule" (hamur.config.ts › modules/feed.ts): myModule.x: Expected number',
  )
})

test("the schema output reaches setup and onUpgrade, and an async validator is awaited", async () => {
  const asyncSchema = `{ "~standard": { version: 1, vendor: "test", async validate(value) { await Promise.resolve(); return { value: { ...value, x: value.x + 1 } }; } } }`
  const { root } = await app({ "modules/m.ts": schemaModule() }, schemaConfig(`{ x: 2, y: 3 }`))
  await createContext({ rootDir: root })
  expect(log()).toEqual([{ x: 2, y: 3, doubled: 4 }])
  await Bun.write(
    join(root, "modules/a.ts"),
    mod(
      `{ meta: { name: "asyncMod" }, schema: ${asyncSchema}, setup(options) { (globalThis.__hamurModuleLog ??= []).push(["async", options]); } }`,
    ),
  )
  await createContext({
    rootDir: root,
    overrides: { use: [(await import(join(root, "modules/a.ts"))).default({ x: 1 })] },
  })
  expect(log()).toContainEqual(["async", { x: 2 }])
})

test("a module without a schema gets the merged options unchanged", async () => {
  const { root } = await app(
    {
      "modules/m.ts": mod(
        `{ meta: { name: "myModule" }, setup(options) { (globalThis.__hamurModuleLog ??= []).push(options); } }`,
      ),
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

test("a module's routeRuleKeys row checks its key in the config's routeRules and fails the build with the config's error", async () => {
  const { root } = await app(
    { "modules/audit.ts": auditModule("audit") },
    `import audit from "./modules/audit.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [audit()], routeRules: { "/x": { audit: "yes" }, "/ok": { audit: true } } }));`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    diagnostic(
      "HAMUR_E0018",
      'Invalid config (hamur.config.ts):\n  routeRules["/x"].audit must be a boolean (got "yes")',
    ),
  )
})

test("an unknown route rule key fails the build with the closest Hamur or module key, and a key no module declares with the keys to use", async () => {
  const failure = async (files: Record<string, string>, config: string) => {
    const { root } = await app(files, config)
    return createContext({ rootDir: root }).then(
      () => "built",
      (error: Error) => error.message,
    )
  }
  expect(
    await failure(
      { "modules/audit.ts": auditModule("audit") },
      `import audit from "./modules/audit.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  use: [audit()],
  routeRules: { "/x": { audti: true }, "/l": [{ when: { has: [{ type: "header", key: "x-a" }] }, noindex: true }, { cach: 1 }] },
}));`,
    ),
  ).toContain(
    diagnostic(
      "HAMUR_E0018",
      'Invalid config (hamur.config.ts):\n  routeRules["/x"] has no key "audti"; did you mean "audit"?\n  routeRules["/l"][1] has no key "cach"; did you mean "cache"?',
    ),
  )
  expect(
    await failure(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: { "/x": { audit: true } } }));`,
    ),
  ).toContain('routeRules["/x"] has no key "audit"; use redirect, rewrite, proxy, ')
})

test("addRouteRules in the setup of a module installed before the owner is checked by the owner's row", async () => {
  const adds = (rules: string) => `import { addRouteRules, defineModule } from "hamur/kit";
export default defineModule({ meta: { name: "early" }, setup() { addRouteRules(${rules}); } });`
  const failing = await app(
    { "modules/early.ts": adds(`{ "/y": { audit: "yes" } }`), "modules/audit.ts": auditModule("audit") },
    `import early from "./modules/early.ts";
import audit from "./modules/audit.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [early(), audit()] }));`,
  )
  await expect(createContext({ rootDir: failing.root })).rejects.toThrow(
    diagnostic("HAMUR_E1286", 'routeRules["/y"].audit must be a boolean (got "yes") (from addRouteRules)'),
  )
  const misspelled = await app(
    { "modules/early.ts": adds(`{ "/z": { audti: true } }`), "modules/audit.ts": auditModule("audit") },
    `import early from "./modules/early.ts";
import audit from "./modules/audit.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [early(), audit()] }));`,
  )
  await expect(createContext({ rootDir: misspelled.root })).rejects.toThrow(
    diagnostic("HAMUR_E1286", 'routeRules["/z"] has no key "audti"; did you mean "audit"? (from addRouteRules)'),
  )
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
${second ? 'import b from "./modules/b.ts";\n' : ""}import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [a()${second ? ", b()" : ""}] }));`,
    )
    await expect(createContext({ rootDir: root })).rejects.toThrow(message)
    expect(log()).toEqual([])
  }
})

test("an unknown key in a page's meta.rules fails the build naming the page", async () => {
  const { root } = await app(
    { "app/pages/x.ts": `export const meta = { rules: { cach: 60 } };\nexport default () => "x";` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
  )
  await expect(createContext({ rootDir: root })).rejects.toThrow(
    diagnostic(
      "HAMUR_E1286",
      'routeRules["/x"] has no key "cach"; did you mean "cache"? (from meta.rules of app/pages/x.ts)',
    ),
  )
})
