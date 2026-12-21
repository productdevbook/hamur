import { afterEach, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { addBuildLogSink } from "../log/index.ts"
import { __hamurDynamicImport } from "../runtime/dynamic.ts"
import { build } from "./build.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { rewriteDynamicImports } from "./dynamic-import.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILE = join(import.meta.dir, "app/pages/x.ts")
const WARNING = "import() with a computed specifier is not bundled; it loads at run time from the page's URL"

test("a template with a static directory and an extension becomes a lookup over its glob, with the import on the first line", () => {
  const out = rewriteDynamicImports("export const load = (lang) => import(`./loc/${lang}.json`);\n", FILE, false)
  expect(out.code).toBe(
    `import { __hamurDynamicImport } from "../../../runtime/dynamic.ts"; export const load = (lang) => __hamurDynamicImport(import.meta.glob("./loc/*.json"), \`./loc/\${lang}.json\`);\n`,
  )
  expect(out.computed).toEqual([])
})

test("each variable part is one segment, and ../ and a static prefix are kept", () => {
  expect(rewriteDynamicImports("import(`../a/${x}/b-${y}.ts`)", FILE, false).code).toContain(
    `import.meta.glob("../a/*/b-*.ts")`,
  )
})

test("a shebang stays on the first line", () => {
  expect(rewriteDynamicImports("#!/usr/bin/env bun\nimport(`./a/${x}.ts`)", FILE, false).code).toStartWith(
    "#!/usr/bin/env bun\nimport { __hamurDynamicImport } from ",
  )
})

test("forms the rewrite does not take are reported as computed, with line and column", () => {
  const code =
    "import(`${pkg}`);\nimport(`./${x}.json`);\nimport(`./a/${x}`);\nimport(`./a/${x}.${ext}`);\n  import('./a/' + x + '.json');\nimport(name);\nimport(`pkg/${x}.js`);"
  const out = rewriteDynamicImports(code, FILE, false)
  expect(out.code).toBeUndefined()
  expect(out.computed).toEqual([1, 2, 3, 4, 5, 6, 7].map((line) => ({ line, column: line === 5 ? 3 : 1 })))
})

test("a literal specifier, a plain template, a property call, a string and a comment are not computed", () => {
  const out = rewriteDynamicImports(
    "import('./a.ts'); import(`./a.ts`); x.import(y); const s = 'import(z)'; // import(w)\n/* import(v) */",
    FILE,
    false,
  )
  expect(out).toEqual({ computed: [] })
})

test("a literal specifier with an escape is not computed, and a concatenation of literals is", () => {
  const literals = ['import("C:\\\\app\\\\x.ts");', "import('./a\\u0062.ts');", "import(`./a\\u0062.ts`);"]
  expect(rewriteDynamicImports(literals.join("\n"), FILE, false)).toEqual({ computed: [] })
  const joined = 'import("C:\\\\" + name);\nimport(`./a/` + `x.ts`);'
  expect(rewriteDynamicImports(joined, FILE, false).computed).toEqual([
    { line: 1, column: 1 },
    { line: 2, column: 1 },
  ])
})

test("either ignore comment silences the warning, and an ignored template that would be rewritten still is", () => {
  expect(
    rewriteDynamicImports("import(/* @hamur-ignore */ pkg); import(/* @vite-ignore */ `${pkg}`);", FILE, false)
      .computed,
  ).toEqual([])
  expect(rewriteDynamicImports("import(/* @vite-ignore */ `./a/${x}.ts`)", FILE, false).code).toContain(
    "__hamurDynamicImport(",
  )
})

test("the helper returns the entry's promise and rejects an unknown key", async () => {
  const glob = { "./loc/fr.json": async () => ({ name: "fr" }) }
  expect(await __hamurDynamicImport(glob, "./loc/fr.json")).toEqual({ name: "fr" })
  await expect(__hamurDynamicImport(glob, "./loc/zz.json")).rejects.toThrow(
    "Unknown variable dynamic import: ./loc/zz.json",
  )
  await expect(__hamurDynamicImport(glob, "toString")).rejects.toThrow("Unknown variable dynamic import: toString")
})

const apps: FakeApp[] = []
const servers: ServedOutput[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.stop()))
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

async function warnings(files: Record<string, string>): Promise<string[]> {
  const app = await createApp(files)
  apps.push(app)
  const lines: string[] = []
  const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
  try {
    await buildClient(await createContext({ rootDir: app.root }))
  } finally {
    remove()
  }
  return lines.filter((line) => line.includes(WARNING))
}

test("the routes module written with a Windows path holds no computed import", async () => {
  const app = await createApp({ "app/pages/index.ts": "export default () => null;\n" })
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  const file = "C:\\app\\pages\\index.ts"
  hamur.routes[0]!.file = file
  const code = await hamur.vfs.source("#hamur/routes", "client")
  expect(code).toContain(`component: () => import(${JSON.stringify(file)})`)
  expect(rewriteDynamicImports(code, FILE, false)).toEqual({ computed: [] })
}, 60_000)

const LOC = { "app/loc/fr.json": `{"name":"fr"}`, "app/loc/en.json": `{"name":"en"}` }

test("an import with a computed specifier builds unchanged and warns once, at its position", async () => {
  const lines = await warnings({
    "app/utils/x.ts": "export const load = (pkg: string) => import(`${pkg}`);\nexport const again = 1;\n",
    "app/pages/index.ts": `import { load } from "../utils/x.ts"; export default () => typeof load;`,
  })
  expect(lines).toHaveLength(1)
  expect(lines[0]).toStartWith(`app/utils/x.ts:1:38: HAMUR_W1218 ${WARNING}`)
}, 60_000)

test("either ignore comment silences the warning, and a file outside the client bundle is not warned about", async () => {
  const lines = await warnings({
    "app/utils/a.ts": "export const a = (pkg: string) => import(/* @hamur-ignore */ pkg);\n",
    "app/utils/b.ts": "export const b = (pkg: string) => import(/* @vite-ignore */ `${pkg}`);\n",
    "app/utils/dead.ts": "export const dead = (pkg: string) => import(`${pkg}`);\n",
    "app/pages/index.ts": `import { a } from "../utils/a.ts"; import { b } from "../utils/b.ts"; export default () => typeof a + typeof b;`,
  })
  expect(lines).toEqual([])
}, 60_000)

test("a page loading a template of a directory renders the file the request names in a built bun preset, an unknown key rejects, and the client bundle holds every file", async () => {
  const app = await createApp(
    {
      ...LOC,
      "app/utils/loc.ts": "export const load = (lang: string) => import(`../loc/${lang}.json`);\n",
      "app/pages/index.ts": `import { load } from "../utils/loc.ts"; export default () => typeof load;`,
      "GET /l": `import { load } from "../../app/utils/loc.ts";
export default async (event) => {
  const lang = new URL(event.request.url).searchParams.get("lang");
  try {
    return (await load(lang)).default.name;
  } catch (error) {
    return error.message;
  }
};`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  apps.push(app)
  await build(await createContext({ rootDir: app.root }))
  const served = await serveOutput(app.root, "bun")
  servers.push(served)
  expect(await (await fetch(`${served.origin}/l?lang=fr`)).text()).toBe("fr")
  expect(await (await fetch(`${served.origin}/l?lang=en`)).text()).toBe("en")
  expect(await (await fetch(`${served.origin}/l?lang=zz`)).text()).toBe(
    "Unknown variable dynamic import: ../loc/zz.json",
  )
  const client = await createApp({
    ...LOC,
    "app/utils/loc.ts": "export const load = (lang: string) => import(`../loc/${lang}.json`);\n",
    "app/pages/index.ts": `import { load } from "../utils/loc.ts"; export default () => typeof load;`,
  })
  apps.push(client)
  const hamur = await createContext({ rootDir: client.root })
  await buildClient(hamur)
  const text = (
    await Promise.all(
      Object.values(hamur.chunkURLs!).map((url) => readFile(join(client.root, ".output/public", url), "utf8")),
    )
  ).join("\n")
  expect(text).toContain(`"fr"`)
  expect(text).toContain(`"en"`)
  expect(text).toContain("../loc/fr.json")
}, 120_000)
