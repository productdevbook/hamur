import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { usesFromJson, usesToJson, type HamurModule, type ModuleUse } from "../kit/module.ts"
import { loadConfig } from "./load.ts"
import { sourcesOf } from "./tree.ts"

const roots: string[] = []

afterEach(async () => {
  await Promise.all(roots.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

const USE = JSON.stringify(join(import.meta.dir, "use.ts"))
const KIT = JSON.stringify(join(import.meta.dir, "../kit/module.ts"))

async function files(entries: Record<string, string>): Promise<string> {
  const root = await realpath(await mkdtemp(join(tmpdir(), "hamur-tree-")))
  roots.push(root)
  for (const [file, content] of Object.entries(entries)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await Bun.write(join(root, file), content)
  }
  return root
}

const module = (name: string, extra = "") =>
  `import { defineModule } from ${KIT};\nexport default defineModule({ meta: { name: ${JSON.stringify(name)} }${extra} });\n`
const layer = (body: string, imports = "") =>
  `import { defineConfig } from ${USE};\n${imports}export default defineConfig(() => (${body}));\n`
const names = (uses: readonly ModuleUse[]) => uses.map((use) => (use["~use"] as HamurModule).meta?.name)
const optionsOf = (uses: readonly ModuleUse[], name: string) =>
  uses.find((use) => (use["~use"] as HamurModule).meta?.name === name)?.options

test("modules install in list order, depth first: a layer's modules where the layer is listed, the app's own after them", async () => {
  const dir = await files({
    "modules/a.ts": module("a"),
    "modules/b.ts": module("b"),
    "modules/c.ts": module("c"),
    "modules/d.ts": module("d"),
    "modules/e.ts": module("e"),
    "layers/one/hamur.config.ts": layer(
      "{ use: [a(), b()] }",
      'import a from "../../modules/a.ts";\nimport b from "../../modules/b.ts";\n',
    ),
    "layers/two/hamur.config.ts": layer("{ use: [c()] }", 'import c from "../../modules/c.ts";\n'),
    "hamur.config.ts": `import d from "./modules/d.ts";
import e from "./modules/e.ts";
import one from "./layers/one/hamur.config.ts";
import two from "./layers/two/hamur.config.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [d(), one(), two(), e()] }));`,
  })
  const config = await loadConfig({ rootDir: dir })
  expect(names(config.modules)).toEqual(["d", "a", "b", "c", "e"])
  expect(config.layers.map((entry) => entry.rootDir)).toEqual([join(dir, "layers/one"), join(dir, "layers/two")])
})

test("a module's own use installs before it, and its options for that module are defaults the app's options change", async () => {
  const dir = await files({
    "modules/sitemap.ts": module("sitemap"),
    "modules/feed.ts": `import { defineModule } from ${KIT};
import sitemap from "./sitemap.ts";
export default defineModule({ meta: { name: "feed" }, use: [sitemap({ hostname: "https://feed.example", changefreq: "daily" })] });
`,
    "hamur.config.ts": `import feed from "./modules/feed.ts";
import sitemap from "./modules/sitemap.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [feed(), sitemap({ hostname: "https://example.com" })] }));`,
  })
  const config = await loadConfig({ rootDir: dir })
  expect(names(config.modules)).toEqual(["sitemap", "feed"])
  expect(optionsOf(config.modules, "sitemap")).toEqual({ hostname: "https://example.com", changefreq: "daily" })
  expect(sourcesOf(config.modules[0]!)).toEqual(["hamur.config.ts", "modules/feed.ts"])
})

test("options merge by module in pre-order: the app over a layer, a layer over the layers it uses; core keys merge by root the same way", async () => {
  const dir = await files({
    "modules/sitemap.ts": module("sitemap"),
    "layers/one/hamur.config.ts": layer(
      '{ use: [three(), sitemap({ exclude: ["/one/**"], hostname: "https://one.example" })], runtimeConfig: { public: { a: "one", b: "one" } } }',
      'import sitemap from "../../modules/sitemap.ts";\nimport three from "../three/hamur.config.ts";\n',
    ),
    "layers/three/hamur.config.ts": layer(
      '{ use: [sitemap({ exclude: ["/three/**"], priority: 3 })], runtimeConfig: { public: { b: "three", c: "three" } } }',
      'import sitemap from "../../modules/sitemap.ts";\n',
    ),
    "layers/two/hamur.config.ts": layer('{ runtimeConfig: { public: { c: "two", d: "two" } } }'),
    "hamur.config.ts": `import sitemap from "./modules/sitemap.ts";
import one from "./layers/one/hamur.config.ts";
import two from "./layers/two/hamur.config.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [one(), two(), sitemap({ hostname: "https://example.com" })], runtimeConfig: { public: { a: "app" } } }));`,
  })
  const config = await loadConfig({ rootDir: dir })
  expect(config.runtimeConfig.public).toEqual({ a: "app", b: "one", c: "three", d: "two" })
  expect(config.layers.map((entry) => entry.rootDir)).toEqual([
    join(dir, "layers/one"),
    join(dir, "layers/three"),
    join(dir, "layers/two"),
  ])
  expect(optionsOf(config.modules, "sitemap")).toEqual({
    hostname: "https://example.com",
    exclude: ["/one/**"],
    priority: 3,
  })
  expect(sourcesOf(config.modules[0]!)).toEqual([
    "hamur.config.ts",
    "layers/one/hamur.config.ts",
    "layers/three/hamur.config.ts",
  ])
})

test("a layer's root is its config file's folder, a package's root under node_modules, compiled or not, whatever helper made it", async () => {
  const dir = await files({
    "layers/local/hamur.config.ts": layer("{}"),
    "node_modules/acme-layer/package.json": `{ "name": "acme-layer", "exports": { "./layer": "./config/hamur.config.ts" } }`,
    "node_modules/acme-layer/config/hamur.config.ts": layer('{ name: "acme" }'),
    "node_modules/acme-built/package.json": `{ "name": "acme-built", "type": "module", "exports": "./dist/hamur.config.js" }`,
    "node_modules/acme-built/dist/hamur.config.js": layer("{}"),
    "layers/shared.ts": `import { defineConfig } from ${USE};\nexport const tail = (name) => defineConfig(() => ({ name }));\nexport const kept = (name) => {\n  const config = defineConfig(() => ({ name }));\n  return config;\n};\n`,
    "layers/base/hamur.config.ts": `import { tail } from "../shared.ts";\nexport default tail("base");\n`,
    "layers/other/hamur.config.ts": `import { kept } from "../shared.ts";\nexport default kept("other");\n`,
    "hamur.config.ts": `import local from "./layers/local/hamur.config.ts";
import acme from "acme-layer/layer";
import built from "acme-built";
import base from "./layers/base/hamur.config.ts";
import other from "./layers/other/hamur.config.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [local(), acme(), built(), base(), other()] }));`,
  })
  const config = await loadConfig({ rootDir: dir })
  expect(config.layers.map((entry) => [entry.name ?? null, entry.rootDir, entry.srcDir])).toEqual([
    [null, join(dir, "layers/local"), join(dir, "layers/local/app")],
    ["acme", join(dir, "node_modules/acme-layer"), join(dir, "node_modules/acme-layer/app")],
    [null, join(dir, "node_modules/acme-built"), join(dir, "node_modules/acme-built/app")],
    ["base", join(dir, "layers/base"), join(dir, "layers/base/app")],
    ["other", join(dir, "layers/other"), join(dir, "layers/other/app")],
  ])
})

test("a linked or workspace package is a layer's root without node_modules in its real path; a folder without package.json in the app is its own", async () => {
  const dir = await files({
    "package.json": `{ "name": "workspace", "private": true }`,
    "ui-layer/package.json": `{ "name": "ui-layer", "type": "module", "exports": { "./layer": "./dist/hamur.config.js" } }`,
    "ui-layer/dist/hamur.config.js": layer('{ name: "ui" }'),
    "app/package.json": `{ "name": "app", "private": true }`,
    "app/layers/plain/hamur.config.ts": layer('{ name: "plain" }'),
    "app/hamur.config.ts": `import ui from "ui-layer/layer";
import plain from "./layers/plain/hamur.config.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [ui(), plain()] }));`,
  })
  await mkdir(join(dir, "app/node_modules"))
  await symlink(join(dir, "ui-layer"), join(dir, "app/node_modules/ui-layer"), "dir")
  const config = await loadConfig({ rootDir: join(dir, "app") })
  expect(config.layers.map((entry) => [entry.name, entry.rootDir, entry.srcDir])).toEqual([
    ["ui", join(dir, "ui-layer"), join(dir, "ui-layer/app")],
    ["plain", join(dir, "app/layers/plain"), join(dir, "app/layers/plain/app")],
  ])
})

test("a module and a layer made by a second copy of hamur are recognised by their Symbol.for brand", async () => {
  const dir = await files({
    "copy/made.ts": `export const copy = Object.assign((options) => Object.freeze({ "~use": copy, options: options ?? {} }), { meta: { name: "copied" } });
Object.defineProperty(copy, Symbol.for("hamur.module"), { value: { file: undefined } });
`,
    "copy/hamur.config.ts": `const layer = (options) => Object.freeze({ "~use": layer, options: options ?? {} });
Object.defineProperty(layer, Symbol.for("hamur.config"), { value: { source: { name: "copied-layer" } } });
export default layer;
`,
    "hamur.config.ts": `import { copy } from "./copy/made.ts";
import layer from "./copy/hamur.config.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [layer(), copy({ a: 1 })] }));`,
  })
  const config = await loadConfig({ rootDir: dir })
  expect(names(config.modules)).toEqual(["copied"])
  expect(optionsOf(config.modules, "copied")).toEqual({ a: 1 })
  expect(config.layers.map((entry) => [entry.name, entry.rootDir])).toEqual([["copied-layer", join(dir, "copy")]])
})

test("a module installs once, by object or by meta.name; a layer loads once, by its root; a layer and a module never match", async () => {
  const dir = await files({
    "modules/copy-one.ts": module("x"),
    "modules/copy-two.ts": module("x"),
    "modules/base.ts": module("base"),
    "layers/base/hamur.config.ts": layer('{ runtimeConfig: { public: { base: "layer" } } }'),
    "layers/other/hamur.config.ts": layer("{ use: [base()] }", 'import base from "../base/hamur.config.ts";\n'),
    "hamur.config.ts": `import one from "./modules/copy-one.ts";
import two from "./modules/copy-two.ts";
import baseModule from "./modules/base.ts";
import base from "./layers/base/hamur.config.ts";
import other from "./layers/other/hamur.config.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [one({ a: 1 }), base(), two({ a: 2, b: 2 }), other(), base(), one({ c: 3 }), baseModule()] }));`,
  })
  const config = await loadConfig({ rootDir: dir })
  expect(names(config.modules)).toEqual(["x", "base"])
  expect(optionsOf(config.modules, "x")).toEqual({ a: 1, b: 2, c: 3 })
  expect(config.layers.map((entry) => entry.rootDir)).toEqual([join(dir, "layers/base"), join(dir, "layers/other")])
})

test("modules or layers that use each other fail with the cycle", async () => {
  const modules = await files({
    "modules/pair.ts": `import { defineModule } from ${KIT};
export const a = defineModule({ meta: { name: "a" } });
export const b = defineModule({ meta: { name: "b" }, use: [a()] });
a.use = [b()];
`,
    "hamur.config.ts": `import { a } from "./modules/pair.ts";\nimport { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [a()] }));`,
  })
  await expect(loadConfig({ rootDir: modules })).rejects.toThrow(
    diagnostic("HAMUR_E1293", "Uses form a cycle: a → b → a"),
  )
  const layers = await files({
    "a/hamur.config.ts": layer("{ use: [b()] }", 'import b from "../b/hamur.config.ts";\n'),
    "b/hamur.config.ts": layer("{ use: [a()] }", 'import a from "../a/hamur.config.ts";\n'),
    "app/hamur.config.ts": `import a from "../a/hamur.config.ts";\nimport { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [a()] }));`,
  })
  await expect(loadConfig({ rootDir: join(layers, "app") })).rejects.toThrow(
    diagnostic("HAMUR_E1293", "Uses form a cycle: a → b → a"),
  )
})

test("a module or a layer that is not called, and a module key at the top of a config, fail with what to write", async () => {
  const dir = await files({
    "modules/sitemap.ts": module("sitemap"),
    "layers/base/hamur.config.ts": layer('{ sitemap: { hostname: "https://base.example" } }'),
    "hamur.config.ts": `import sitemap from "./modules/sitemap.ts";
import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [base(), sitemap, base, sitemap()], sitemap: { hostname: "https://example.com" } }));`,
  })
  await expect(loadConfig({ rootDir: dir })).rejects.toThrow(
    diagnostic(
      "HAMUR_E0018",
      [
        "Invalid config (hamur.config.ts):",
        "  use[1] is a module, not a use of one; call it: sitemap()",
        "  use[2] is a module, not a use of one; call it: base()",
        "  sitemap is the options of a module; pass them to it: use: [sitemap({ … })]",
        "  layers/base/hamur.config.ts: sitemap is the options of a module; pass them to it: use: [sitemap({ … })]",
      ].join("\n"),
    ),
  )
})

test("a string in use fails with HAMUR_E0220 and the import to write, naming the layer's file", async () => {
  const app = await files({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: ["./layers/base"] }));`,
  })
  await expect(loadConfig({ rootDir: app })).rejects.toThrow(
    diagnostic(
      "HAMUR_E0220",
      'use[0] is "./layers/base", a string; import it and call it: import base from "./layers/base/hamur.config.ts" and use: [base()]',
    ),
  )
  const layered = await files({
    "layers/base/hamur.config.ts": layer('{ use: ["@hamur/db"] }'),
    "hamur.config.ts": `import base from "./layers/base/hamur.config.ts";\nimport { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [base()] }));`,
  })
  await expect(loadConfig({ rootDir: layered })).rejects.toThrow(
    `layers/base/hamur.config.ts: ${diagnostic("HAMUR_E0220", 'use[0] is "@hamur/db", a string; import it and call it: import db from "@hamur/db" and use: [db()]')}`,
  )
})

test("an entry of use that is no use fails with HAMUR_E1290", async () => {
  const dir = await files({
    "hamur.config.ts": `import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [{ setup() {} }] }));`,
  })
  await expect(loadConfig({ rootDir: dir })).rejects.toThrow(
    diagnostic("HAMUR_E1290", "Module use[0] is an object, not a use; call a module made by defineModule({ … })"),
  )
})

test("the overrides' use joins the tree before the app's list and does not replace it", async () => {
  const dir = await files({
    "modules/sitemap.ts": module("sitemap"),
    "modules/feed.ts": module("feed"),
    "hamur.config.ts": `import sitemap from "./modules/sitemap.ts";
import feed from "./modules/feed.ts";
import { defineConfig } from ${USE}\nexport default defineConfig(() => ({ framework: "x", use: [feed(), sitemap({ hostname: "https://example.com", exclude: ["/a"] })] }));`,
  })
  const sitemap = (await import(join(dir, "modules/sitemap.ts"))).default as HamurModule
  const config = await loadConfig({ rootDir: dir, overrides: { use: [sitemap({ hostname: "http://localhost" })] } })
  expect(names(config.modules)).toEqual(["sitemap", "feed"])
  expect(optionsOf(config.modules, "sitemap")).toEqual({ hostname: "http://localhost", exclude: ["/a"] })
  expect(sourcesOf(config.modules[0]!)).toEqual(["overrides", "hamur.config.ts"])
})

test("a use crosses to another process as its module's file, export name and JSON options; a module no file exports cannot", async () => {
  const dir = await files({
    "modules/sitemap.ts": `${module("sitemap")}export const named = defineModule({ meta: { name: "named" } });\n`,
    "modules/inline.ts": `import { defineModule } from ${KIT};\nexport const make = () => defineModule({ meta: { name: "inline" } });\n`,
  })
  const { default: sitemap, named } = await import(join(dir, "modules/sitemap.ts"))
  const json = await usesToJson([sitemap({ hostname: "https://example.com" }), named()], "overrides.use")
  expect(JSON.parse(JSON.stringify(json))).toEqual([
    {
      "hamur:module": join(dir, "modules/sitemap.ts"),
      export: "default",
      options: { hostname: "https://example.com" },
    },
    { "hamur:module": join(dir, "modules/sitemap.ts"), export: "named", options: {} },
  ])
  const back = (await usesFromJson(JSON.parse(JSON.stringify(json))))!
  expect(back.map((use) => [use["~use"], use.options])).toEqual([
    [sitemap, { hostname: "https://example.com" }],
    [named, {}],
  ])
  const { make } = await import(join(dir, "modules/inline.ts"))
  await expect(usesToJson([sitemap(), make()()], "overrides.use")).rejects.toThrow(
    diagnostic(
      "HAMUR_E1291",
      "overrides.use[1] is a module no file exports; export it from a file of its own for a build in another process",
    ),
  )
})
