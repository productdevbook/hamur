import { afterEach, expect, test } from "bun:test"
import { copyFile, readdir } from "node:fs/promises"
import { basename, join, resolve } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import type { HeadInput, PageScript } from "../app/index.ts"
import { build as buildOutput } from "./build.ts"
import { buildClient } from "./client.ts"
import { createContext, type HamurContext } from "./context.ts"
import { importsPlugin } from "./imports.ts"
import { pageScriptGuard, pageScriptJob } from "./page-script.ts"
import { pageScriptChanged, pageScriptInputs, queryPlugin } from "./query.ts"
import type { BuildTarget } from "./vfs.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
const globals = globalThis as { document?: unknown; pageScriptCalls?: string[]; reportError?: unknown }
afterEach(async () => {
  delete globals.document
  delete globals.pageScriptCalls
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const PAGE = `import script from "../copy.ts?script";\nexport default () => JSON.stringify(script);\n`

async function scriptApp(files: Record<string, string>, config: object = {}, page = PAGE) {
  const app = await createApp(
    { "app/pages/index.ts": page, ...files },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => (${JSON.stringify({ framework: "fake", ...config })}));`,
  )
  apps.push(app)
  return { app, hamur: await createContext({ rootDir: app.root }) }
}

const assets = (app: FakeApp): string => join(app.root, ".output/public/_hamur")
const copies = async (app: FakeApp): Promise<string[]> =>
  (await readdir(assets(app)).catch(() => [] as string[])).filter((file) => file.startsWith("copy-")).sort()

/** What `import script from "./copy.ts?script"` gives in the build of `target`. */
async function valueIn(app: FakeApp, hamur: HamurContext, target: BuildTarget): Promise<PageScript> {
  await app.write("app/entry.ts", `import script from "./copy.ts?script";\nexport default script;\n`)
  const result = await Bun.build({
    entrypoints: [join(app.root, "app/entry.ts")],
    plugins: [queryPlugin(hamur, () => Promise.reject(new Error("no asset URL is needed")), target)],
  })
  const file = join(app.root, `value-${target}.mjs`)
  await Bun.write(file, await result.outputs[0]!.text())
  return ((await import(file)) as { default: PageScript }).default
}

const failure = (hamur: HamurContext): Promise<string> =>
  buildClient(hamur).then(
    () => "",
    (error: Error) => error.message,
  )

test("?script is one head entry of the built file, the same in the server and the client build", async () => {
  const { app, hamur } = await scriptApp({ "app/copy.ts": `document.title = "copied";\n` })
  const server = await valueIn(app, hamur, "server")
  const entry: HeadInput = { script: [server, { ...server, tagPosition: "bodyClose" }] }
  expect(entry.script).toHaveLength(2)
  expect(server.src).toMatch(/^\/_hamur\/copy-[0-9a-f]{16}\.js$/)
  expect(server).toEqual({ type: "module", src: server.src, "data-hamur-script": "" })
  const files = await copies(app)
  expect(files.map((file) => `/_hamur/${file}`)).toEqual([server.src])
  expect(await valueIn(app, hamur, "client")).toEqual(server)
  expect(await copies(app)).toEqual(files)
})

test("build.sri and app.crossOrigin add integrity, of the written bytes, and crossorigin", async () => {
  const { app, hamur } = await scriptApp(
    { "app/copy.ts": `document.title = "copied";\n` },
    { app: { crossOrigin: "use-credentials" }, build: { sri: "sha384", sourcemap: { client: "linked" } } },
  )
  const { src, integrity, crossorigin } = await valueIn(app, hamur, "server")
  const bytes = await Bun.file(join(app.root, ".output/public", src)).bytes()
  expect(integrity).toBe(`sha384-${new Bun.CryptoHasher("sha384").update(bytes).digest("base64")}`)
  expect(crossorigin).toBe("use-credentials")
})

test("the file holds its imports, import() included, the client's defines and no import", async () => {
  const { app, hamur } = await scriptApp(
    {
      "app/copy.ts": `import { label } from "helper-pkg";
import type { HeadInput } from "hamur/app";
import settings from "./settings.json";
export type Head = HeadInput;
document.title = [label, settings.name, import.meta.client, import.meta.dev, import.meta.env.MODE, __BRAND__].join("|");
void import("./later.ts");
`,
      "app/settings.json": `{ "name": "json-marker" }`,
      "app/later.ts": `document.title = "later-marker";\n`,
    },
    { build: { define: { __BRAND__: `"brand-marker"` } } },
  )
  await app.write(
    "node_modules/helper-pkg/package.json",
    `{ "name": "helper-pkg", "version": "1.0.0", "main": "index.js" }`,
  )
  await app.write("node_modules/helper-pkg/index.js", `export const label = "package-marker";\n`)
  const { src } = await valueIn(app, hamur, "client")
  const text = await Bun.file(join(app.root, ".output/public", src)).text()
  for (const marker of ["json-marker", "later-marker", "brand-marker", "package-marker"]) expect(text).toContain(marker)
  for (const left of ["import.meta.client", "import.meta.env", "import.meta.dev", "__BRAND__", "hamur/app"])
    expect(text).not.toContain(left)
  expect(new Bun.Transpiler({ loader: "js" }).scanImports(text)).toEqual([])
  expect(await copies(app)).toHaveLength(1)
})

test("start and stop do nothing when called twice, and the file starts itself only where a script element has its URL", async () => {
  const { app, hamur } = await scriptApp({
    "app/copy.ts": `const calls = (globalThis as unknown as { pageScriptCalls: string[] }).pageScriptCalls;
calls.push("top");
export default () => {
  calls.push("start");
  return () => void calls.push("stop");
};
`,
  })
  const { src } = await valueIn(app, hamur, "server")
  const file = join(app.root, ".output/public", src)
  const calls: string[] = (globals.pageScriptCalls = [])
  globals.document = { scripts: [{ src: "" }, { src: "http://localhost/other.js" }] }
  const script = (await import(file)) as { start(): void; stop(): void }
  expect(calls).toEqual(["top"])
  script.stop()
  script.start()
  script.start()
  script.stop()
  script.stop()
  expect(calls).toEqual(["top", "start", "stop"])
  script.start()
  expect(calls).toEqual(["top", "start", "stop", "start"])

  const named = join(app.root, "named.mjs")
  await copyFile(file, named)
  calls.length = 0
  globals.document = { scripts: [{ src: Bun.pathToFileURL(named).href }] }
  const self = (await import(named)) as { start(): void }
  self.start()
  expect(calls).toEqual(["top", "start"])
})

test("a default export that is not a function is reported by the tag that loads it, naming the file and what it is", async () => {
  const { app, hamur } = await scriptApp({ "app/copy.ts": "export default { start() {} };\n" })
  const { src } = await valueIn(app, hamur, "server")
  const file = join(app.root, ".output/public", src)
  const reported: Error[] = []
  const original = globals.reportError
  globals.reportError = (error: Error) => void reported.push(error)
  try {
    globals.document = { scripts: [{ src: Bun.pathToFileURL(file).href }] }
    await import(file)
  } finally {
    globals.reportError = original
  }
  expect(reported.map(({ message }) => message)).toEqual([
    "HAMUR_E3078 the default export of the page script app/copy.ts is not a function (got object); export a function, or nothing",
  ])
})

test("a page script with no default export runs its top-level code alone", async () => {
  const { app, hamur } = await scriptApp({
    "app/copy.ts": `(globalThis as unknown as { pageScriptCalls: string[] }).pageScriptCalls.push("top");\nexport const helper = 1;\n`,
  })
  const { src } = await valueIn(app, hamur, "server")
  const calls: string[] = (globals.pageScriptCalls = [])
  globals.document = { scripts: [] }
  const script = (await import(join(app.root, ".output/public", src))) as { start(): void; stop(): void }
  script.start()
  script.stop()
  expect(Object.keys(script).sort()).toEqual(["start", "stop"])
  expect(calls).toEqual(["top"])
})

const MADE = {
  version: 3,
  sources: ["made.coffee"],
  sourcesContent: ['export made = "made"\n'],
  names: [],
  mappings: "AAAA",
}

test.each(["linked", "external", "none"])("build.sourcemap %s of the client is the page script's", async (client) => {
  const { app, hamur } = await scriptApp(
    {
      "app/copy.ts": `import { title } from "./lib/title.ts";\nimport { made } from "./lib/made.js";\ndocument.title = title + made;\n`,
      "app/lib/title.ts": `export const title: string = "copied";\n`,
      "app/lib/made.js": `export const made = "made";\n//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(MADE))}\n`,
    },
    { build: { sourcemap: { client } } },
  )
  const { src } = await valueIn(app, hamur, "server")
  const name = src.slice("/_hamur/".length)
  expect(await copies(app)).toEqual(client === "none" ? [name] : [name, `${name}.map`])
  const text = await Bun.file(join(assets(app), name)).text()
  expect(text.match(/\/\/# sourceMappingURL=(.*)/)?.[1]).toBe(client === "linked" ? `${name}.map` : undefined)
  if (client === "none") return
  const map = (await Bun.file(join(assets(app), `${name}.map`)).json()) as { sources: string[] }
  const named = map.sources.map((source) => resolve(assets(app), source))
  expect(named).toContain(join(app.root, "app/copy.ts"))
  expect(named).toContain(join(app.root, "app/lib/title.ts"))
  expect(named).toContain(join(app.root, "app/lib/made.coffee"))
})

test('build.clientBundle "inline" makes the page script a data: URI and writes no file', async () => {
  const { app, hamur } = await scriptApp(
    { "app/copy.ts": `document.title = "inline-marker";\n` },
    { ssr: false, preset: "static", build: { clientBundle: "inline" } },
  )
  const { src } = await valueIn(app, hamur, "server")
  expect(src).toStartWith("data:text/javascript")
  expect(atob(src.slice(src.indexOf(",") + 1))).toContain("inline-marker")
  expect(await copies(app)).toEqual([])
})

test("build.license lists a package that only a page script bundles", async () => {
  const { app, hamur } = await scriptApp(
    { "app/copy.ts": `import { label } from "helper-pkg";\ndocument.title = label;\n` },
    { build: { license: { fileName: "licenses.json" } } },
  )
  await app.write(
    "node_modules/helper-pkg/package.json",
    `{ "name": "helper-pkg", "version": "1.2.3", "license": "MIT", "main": "index.js" }`,
  )
  await app.write("node_modules/helper-pkg/LICENSE", "helper license")
  await app.write("node_modules/helper-pkg/index.js", `export const label = "package-marker";\n`)
  await buildOutput(hamur)
  const packages = (await Bun.file(join(app.root, ".output/public/licenses.json")).json()) as Array<{ name: string }>
  expect(packages.map(({ name }) => name)).toContain("helper-pkg")
})

test("a process.env read left in a page script fails the build as in any client code", async () => {
  const { hamur } = await scriptApp({
    "app/copy.ts": `import { token } from "./token.ts";\ndocument.title = token;\n`,
    "app/token.ts": `export const token = process.env.SECRET_TOKEN;\n`,
  })
  const message = await failure(hamur)
  expect(message).toContain("HAMUR_E1179")
  expect(message).toContain("app/token.ts:1:22: process.env.SECRET_TOKEN reaches the client bundle")
})

const NO_CLIENT = "it runs without Hamur's client"
const SERVER_CODE = "it is server code"
const NO_BROWSER = "a browser does not have it"
const CODE_ONLY = "it holds JavaScript, TypeScript and JSON only"
const REFUSED: Record<string, string> = {
  hamur: NO_CLIENT,
  "hamur/app": NO_CLIENT,
  "#hamur/env/public": NO_CLIENT,
  "@hamur/adapter-fake": NO_CLIENT,
  "#server": SERVER_CODE,
  "#server/base": SERVER_CODE,
  "server-only": SERVER_CODE,
  "../server/db.ts": SERVER_CODE,
  "./token.server.ts": SERVER_CODE,
  "secret-sdk": SERVER_CODE,
  "secret-sdk/rows": SERVER_CODE,
  "internal-keys": SERVER_CODE,
  "node:fs": NO_BROWSER,
  bun: NO_BROWSER,
  "bun:sqlite": NO_BROWSER,
  "./Button.vue": CODE_ONLY,
  "./Button.svelte": CODE_ONLY,
  "./Button.tsx": CODE_ONLY,
  "./Button": CODE_ONLY,
  "./Button.jsx": CODE_ONLY,
  "./note.mdx": CODE_ONLY,
  "./copy.css": CODE_ONLY,
  "./logo.svg": CODE_ONLY,
  "./helper.ts?url": CODE_ONLY,
  "looks/style.css": CODE_ONLY,
  looks: CODE_ONLY,
}
const DENY_CONFIG = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({
  framework: "fake",
  build: { importProtection: { client: { deny: ["secret-sdk", /^internal-/] } } },
}));
`

async function refusedBy(app: FakeApp): Promise<Array<[importer: string, specifier: string, reason: string]>> {
  const hamur = await createContext({ rootDir: app.root })
  const job = pageScriptJob(hamur, join(app.root, "app/copy.ts"))
  const guard = pageScriptGuard(job)
  const result = await Bun.build({
    ...job.build,
    entrypoints: [job.entry],
    plugins: [guard.plugin, importsPlugin(app.root)],
    target: "browser",
    metafile: true,
    throw: false,
  })
  expect(result.logs.filter(({ level }) => level === "error").map(({ message }) => message)).toEqual([])
  guard.inspect(result.metafile!)
  return guard.refused().map(({ importer, specifier, reason }) => [basename(importer), specifier, reason])
}

test.each(["copy.ts", "helper.ts"])(
  "each import a page script cannot hold is refused where %s writes it",
  async (file) => {
    const app = await createApp({ "app/pages/index.ts": PAGE }, DENY_CONFIG)
    apps.push(app)
    await app.write("app/copy.ts", `import "./helper.ts";\n`)
    await app.write("app/helper.ts", "export {};\n")
    await app.write("app/Button.tsx", "export const Button = null;\n")
    await app.write("server/db.ts", "export const db = 1;\n")
    await app.write("app/token.server.ts", "export const token = 1;\n")
    await app.write("node_modules/looks/package.json", `{ "name": "looks", "version": "1.0.0", "main": "index.css" }`)
    await app.write("node_modules/looks/index.css", ".a { color: red }\n")
    const statements = Object.keys(REFUSED).map((specifier) => `import ${JSON.stringify(specifier)};\n`)
    await app.write(`app/${file}`, `${statements.join("")}${file === "copy.ts" ? "" : "export {};\n"}`)
    const refused = await refusedBy(app)
    expect(new Set(refused.map(([importer]) => importer))).toEqual(new Set([file]))
    expect(Object.fromEntries(refused.map(([, specifier, reason]) => [specifier, reason]))).toEqual(REFUSED)
  },
)

test("import() and require() of server code are refused, and a package's own files, a JSON file and a type-only import pass", async () => {
  const app = await createApp({
    "app/pages/index.ts": PAGE,
    "app/copy.ts": `import { label } from "helper-pkg";
import type { HeadInput } from "hamur/app";
import { type Head, helper } from "#app/helper.ts";
import settings from "./settings.json";

export type All = HeadInput | Head;
document.title = label + helper + settings.name;
void import("../server/a.ts");
`,
    "app/helper.ts": `export type Head = string;\nexport const helper = "x";\nrequire("../server/b.ts");\n`,
    "app/settings.json": `{ "name": "x" }`,
    "server/a.ts": "export {};\n",
    "server/b.ts": "export {};\n",
  })
  apps.push(app)
  await app.write("package.json", JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } }))
  await app.write(
    "node_modules/helper-pkg/package.json",
    `{ "name": "helper-pkg", "version": "1.0.0", "main": "index.js" }`,
  )
  await app.write("node_modules/helper-pkg/index.js", `export { label } from "./server/label";\n`)
  await app.write("node_modules/helper-pkg/server/label.js", `export const label = "x";\n`)
  expect(await refusedBy(app)).toEqual([
    ["copy.ts", "../server/a.ts", SERVER_CODE],
    ["helper.ts", "../server/b.ts", SERVER_CODE],
  ])
})

test("a refused import fails the build with the file that writes it and the page script, and its fix is noticed", async () => {
  const { app, hamur } = await scriptApp({
    "app/copy.ts": `import "./lib/theme.ts";\n`,
    "app/lib/theme.ts": `import { useHead } from "hamur/app";\nuseHead({});\n`,
  })
  expect(await failure(hamur)).toContain(
    `HAMUR_E1480 app/lib/theme.ts imports "hamur/app", which a page script cannot hold: ${NO_CLIENT} (page script app/copy.ts)`,
  )
  expect(pageScriptChanged(hamur, [join(app.root, "app/lib/theme.ts")])).toBe(true)
  await app.write("app/lib/theme.ts", `document.title = "fixed";\n`)
  expect(await failure(hamur)).toBe("")
  expect(await copies(app)).toHaveLength(1)
})

test.each([
  [
    `"../a.css?script"`,
    `app/pages/index.ts: HAMUR_E1479 "../a.css?script": ?script takes .js, .mjs, .ts or .mts files`,
  ],
  [`"../view.tsx?script"`, `HAMUR_E1479 "../view.tsx?script"`],
  [`"../copy.ts?script&url"`, `"../copy.ts?script&url": one query per import`],
  [
    `"../copy.ts?script" with { type: "text" }`,
    `app/pages/index.ts:1:1: HAMUR_E1421 use either ?script or with { type }, not both`,
  ],
  [`"../broken.ts?script"`, "app/broken.ts: "],
])("a bad ?script import fails the build: %s", async (specifier, message) => {
  const { hamur } = await scriptApp(
    {
      "app/copy.ts": "export {};\n",
      "app/a.css": ".a { color: red }\n",
      "app/view.tsx": "export {};\n",
      "app/broken.ts": "const = 1;\n",
    },
    {},
    `import script from ${specifier};\nexport default () => String(script);\n`,
  )
  expect(await failure(hamur)).toContain(message)
})

test("a server-only file is not a page script", async () => {
  const { hamur } = await scriptApp(
    { "app/copy.server.ts": "export {};\n" },
    {},
    `import script from "../copy.server.ts?script";\nexport default () => String(script);\n`,
  )
  expect(await failure(hamur)).toContain("copy.server.ts")
})

test("a page script is built from its imports, which a save in dev is compared with, and not from the module that wraps it", async () => {
  const { app, hamur } = await scriptApp({
    "app/copy.ts": `import { title } from "./title.ts";\ndocument.title = title;\n`,
    "app/title.ts": `export const title = "first";\n`,
  })
  const first = await valueIn(app, hamur, "server")
  expect(
    pageScriptInputs(hamur)
      .map((file) => basename(file))
      .sort(),
  ).toEqual(["copy.ts", "title.ts"])
  expect(pageScriptChanged(hamur, [join(app.root, "app/title.ts")])).toBe(true)
  expect(pageScriptChanged(hamur, [join(app.root, "app/entry.ts")])).toBe(false)
  await app.write("app/title.ts", `export const title = "second";\n`)
  expect((await valueIn(app, hamur, "client")).src).not.toBe(first.src)
})
