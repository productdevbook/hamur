import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { createContext, type HamurContext } from "../build/context.ts"
import { islandsRuntimeModule } from "../build/islands.ts"
import { markdownComponentsModule } from "../build/markdown-pages.ts"
import { runBuild } from "../build/shared.ts"
import { createVfs } from "../build/vfs.ts"
import { atLeast } from "../shared/runtimes.ts"
import { createUnitStore } from "./units.ts"
import { createDevVirtual } from "./virtual.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))
const IMPORT = 'import "#hamur/markdown-components";'
const PROSE_A = "app/components/content/ProseA.ts"
const PAGE = { "app/pages/index.ts": `export default () => "home";` }
const FIRST = { entry: "./entry.ts", components: "./components.ts", prose: "../app/components/content/ProseA.ts" }
const ORDERS = Object.keys(FIRST) as Array<keyof typeof FIRST>

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function context(files: Record<string, string>, dev: boolean, config?: string): Promise<HamurContext> {
  const app = await createApp({ ...PAGE, ...files }, config)
  apps.push(app)
  return createContext({ rootDir: app.root, dev })
}

const page = (...imports: string[]) =>
  [
    ...imports.map((path) => `import ${JSON.stringify(path)};`),
    'import { ProseA, components } from "./entry.ts";',
    "export const read = () => {",
    "  const used = components().ProseA;",
    "  return [used === ProseA, new used() instanceof ProseA, new used().name()].join();",
    "};",
    "export const render = async () => new Response(read());",
    "",
  ].join("\n")

/** A content entry as `@hamur/content` writes one, the generated module, and a `Prose<Tag>` file that extends the entry's default. */
async function cycle(): Promise<{ hamur: HamurContext; root: string; lib: string }> {
  const hamur = await context(
    {
      [PROSE_A]:
        'import { ProseA as Base } from "../../../lib/entry.ts";\nexport default class ProseA extends Base { name() { return "app"; } }\n',
      "lib/defaults.ts": 'export class ProseA { name() { return "default"; } }\n',
      "lib/entry.ts": 'export { ProseA } from "./defaults.ts";\nexport { components } from "./renderer.ts";\n',
      "lib/renderer.ts":
        'import { ProseA } from "./defaults.ts";\nimport { prose } from "./components.ts";\nexport const components = () => ({ ProseA, ...prose });\n',
      "lib/run.ts": "console.log((await import(process.argv[2]!)).read());\n",
    },
    true,
  )
  const root = hamur.options.rootDir
  const lib = join(root, "lib")
  await Bun.write(join(lib, "components.ts"), await markdownComponentsModule(hamur))
  for (const order of ORDERS) {
    await Bun.write(join(lib, `${order}-first.ts`), page(FIRST[order]))
    await Bun.write(join(lib, `dev-${order}.ts`), page("./components.ts", FIRST[order]))
  }
  return { hamur, root, lib }
}

async function run(cwd: string, ...args: string[]): Promise<string> {
  const child = Bun.spawn([process.execPath, ...args], { cwd, stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return code === 0 ? out.trim() : err
}

const EXTENDED = "false,true,app"

test("a Prose<Tag> file that extends its entry's default loads whichever module comes first, unbundled", async () => {
  const { lib } = await cycle()
  for (const order of ORDERS) expect(await run(lib, "run.ts", `./${order}-first.ts`), order).toBe(EXTENDED)
})

test("a Prose<Tag> file that extends its entry's default loads whichever module comes first, in a split bundle", async () => {
  const { lib } = await cycle()
  const entrypoints = ORDERS.map((order) => join(lib, `${order}-first.ts`))
  for (const [name, entries] of [
    ["all", entrypoints],
    ...ORDERS.map((order, at) => [order, [entrypoints[at]!]]),
  ] as Array<[string, string[]]>) {
    const outdir = join(lib, "out", name)
    await Bun.build({ entrypoints: entries, outdir, splitting: true, target: "browser", format: "esm" })
    for (const entry of entries) {
      const file = join(outdir, entry.slice(lib.length + 1).replace(/\.ts$/, ".js"))
      expect(await run(lib, "run.ts", file), `${name}: ${file}`).toBe(EXTENDED)
    }
  }
})

test("a Prose<Tag> file that extends its entry's default loads whichever module comes first, from the dev server's unit store", async () => {
  const { hamur, root, lib } = await cycle()
  for (const order of ORDERS) {
    const id = `#hamur/prose-${order}`
    const vfs = createVfs({ buildDir: join(root, ".hamur"), rootDir: root })
    vfs.set(
      id,
      (_target, module) => `export { read } from ${JSON.stringify(module.importPath(join(lib, `${order}-first.ts`)))};`,
    )
    const config = (): Bun.BuildConfig => ({
      entrypoints: [id],
      root,
      outdir: join(root, "out", order),
      target: "bun",
      format: "esm",
      splitting: true,
      naming: { entry: "index.mjs", chunk: "[name]-[hash].mjs", asset: "assets/[name]-[hash].[ext]" },
      plugins: [vfs.plugin("server")],
      metafile: true,
    })
    const store = createUnitStore(hamur, join(root, "units", order), id, config, (file) => file)
    store.adopt((await runBuild(config(), "server", hamur)).metafile!.inputs)
    let entry: string | undefined
    for (const end = Date.now() + 20_000; !entry && Date.now() < end; await Bun.sleep(50))
      entry = await store.patch([], join(root, "generations", order))
    expect(await run(lib, "run.ts", entry!), order).toBe(EXTENDED)
  }
}, 60_000)

// Runs the output of `--format=internal_bake_dev`: the loader up to its `return T;})`, then the modules object it takes.
const DEV_RUNNER = `const [file, id] = process.argv.slice(2);
const source = await Bun.file(file).text();
const cut = source.indexOf("return T;})") + "return T;})".length;
const loader = (0, eval)(source.slice(0, cut))(false, import.meta);
const rest = source.slice(cut);
await loader.registerUpdate((0, eval)("({" + rest.slice(0, rest.lastIndexOf("}, {\\n  main:")) + "})"), null, null);
console.log(await (await loader.handleRequest(new Request("http://localhost/"), id, [id], null, [], {})).text());
`

async function runDev(lib: string, name: string): Promise<string> {
  const bundle = join(lib, `${name}.out.js`)
  await Bun.write(bundle, await run(lib, "build", `./${name}.ts`, "--format=internal_bake_dev", "--target=bun"))
  return run(lib, "dev-runner.ts", bundle, `${name}.ts`)
}

test("with #hamur/markdown-components first, a Prose<Tag> file that extends its entry's default loads in Bun's dev format, which fails from the entry alone before Bun 1.5.0", async () => {
  const { lib } = await cycle()
  await Bun.write(join(lib, "dev-runner.ts"), DEV_RUNNER)
  for (const order of ORDERS) expect(await runDev(lib, `dev-${order}`), order).toBe(EXTENDED)
  const alone = await runDev(lib, "entry-first")
  if (atLeast(Bun.version, "1.5.0")) expect(alone).toBe(EXTENDED)
  else expect(alone).toContain("TypeError")
})

async function devEntry(hamur: HamurContext): Promise<string> {
  const virtual = createDevVirtual(hamur, join(hamur.options.rootDir, ".hamur/dev"))
  await virtual.write()
  return Bun.file(join(virtual.dir, "client-entry.ts")).text()
}

const PROSE = "export default () => '';\n"
const EXTENDS = 'import { ProseA } from "@hamur/content/fake";\nexport default class extends ProseA {}\n'
const LAYER = {
  files: {
    "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
    "layers/base/app/components/content/ProseA.ts": EXTENDS,
  },
  config: `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG};
export default defineConfig(() => ({ framework: "fake", use: [base()] }));`,
}

test("the dev client entry imports #hamur/markdown-components first when a Prose<Tag> file of the app or a layer imports the library's content entry, and not for any other file", async () => {
  expect((await devEntry(await context({ [PROSE_A]: EXTENDS }, true))).split("\n")[0]).toBe(IMPORT)
  expect((await devEntry(await context(LAYER.files, true, LAYER.config))).split("\n")[0]).toBe(IMPORT)
  const others: Record<string, string>[] = [
    {},
    { [PROSE_A]: PROSE },
    { [PROSE_A]: 'import { readFileSync } from "node:fs";\nexport default () => readFileSync("a", "utf8");\n' },
    {
      [PROSE_A]: 'import type { ProseProps } from "@hamur/content/fake";\nexport default (props: ProseProps) => "";\n',
    },
    { [PROSE_A]: 'import { ProseA } from "@hamur/content/other";\nexport default ProseA;\n' },
    { [PROSE_A]: `// ${EXTENDS.replaceAll("\n", " ")}\n${PROSE}` },
    { "app/components/content/Alert.ts": EXTENDS },
  ]
  for (const files of others)
    expect(await devEntry(await context(files, true)), JSON.stringify(files)).not.toContain(IMPORT)
})

test("a saved Prose<Tag> file that gains or loses the import of the content entry rewrites the dev client entry, and no other save does", async () => {
  const hamur = await context({ [PROSE_A]: PROSE }, true)
  const file = join(hamur.options.rootDir, PROSE_A)
  const virtual = createDevVirtual(hamur, join(hamur.options.rootDir, ".hamur/dev"))
  await virtual.write()
  const entry = () => Bun.file(join(virtual.dir, "client-entry.ts")).text()
  await Bun.write(file, PROSE.replace("''", "'b'"))
  expect(await virtual.refreshProse([file])).toBe(false)
  expect(await entry()).not.toContain(IMPORT)
  await Bun.write(file, EXTENDS)
  expect(await virtual.refreshProse([join(hamur.options.rootDir, "app/pages/index.ts")])).toBe(false)
  expect(await virtual.refreshProse([file])).toBe(true)
  expect((await entry()).split("\n")[0]).toBe(IMPORT)
  expect(await virtual.refreshProse([file])).toBe(false)
  await Bun.write(file, PROSE)
  expect(await virtual.refreshProse([file])).toBe(true)
  expect(await entry()).not.toContain(IMPORT)
})

test("a production client entry and the islands runtime never import #hamur/markdown-components", async () => {
  const hamur = await context({ [PROSE_A]: EXTENDS }, false)
  expect(await hamur.vfs.source("#hamur/client-entry", "client")).not.toContain("#hamur/markdown-components")
  expect(islandsRuntimeModule(hamur)).not.toContain("#hamur/markdown-components")
})
