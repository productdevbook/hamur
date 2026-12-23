import { afterEach, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, readdir, realpath, rm, stat, symlink, utimes } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { addWasm } from "../../../../tests/utils/wasm.ts"
import { ASSET_EXTENSIONS } from "./assets.ts"
import { addLayout, addRouteMiddleware, defineModule } from "../kit/index.ts"
import { createContext } from "./context.ts"
import { declaredPluginName, isSolutionTsconfig, providedKeys } from "./typegen.ts"
import { writePageTypes } from "./typegen-pages.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const config = (body: string, imports = "") =>
  `${imports}import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", ${body} }));`
const BASE = `import base from "./layers/base/hamur.config.ts";\n`
const types = async (app: FakeApp) => (await readdir(join(app.root, ".hamur/types"))).sort()

async function typegenApp(files: Record<string, string>, body: string, imports = ""): Promise<FakeApp> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config(body, imports))
  apps.push(app)
  await createContext({ rootDir: app.root })
  return app
}

test("functions.d.ts holds the id table of the door's handlers, each typed from its definition", async () => {
  const fn = `import { defineHandler } from "hamur/server";\nexport const list = defineHandler({ method: "GET", handler: () => [1] });\nexport type Row = number;\n`
  const app = await typegenApp(
    {
      "server/index.ts": `export { list } from "./admin/users.ts";\n`,
      "server/admin/users.ts": fn,
      "server/helpers.ts": `export const x = 1;`,
    },
    "",
  )
  const id = new Bun.CryptoHasher("sha256").update("#server#list").digest("hex").slice(0, 16)
  const type = `typeof import("../../server/admin/users")["list"]`
  expect(await Bun.file(join(app.root, ".hamur/types/functions.d.ts")).text()).toBe(
    [
      "interface HamurFunctions {",
      `  "admin/users.ts#list": { id: "${id}"; input: Parameters<${type}>[0]; output: Awaited<ReturnType<${type}>> };`,
      "}",
      "",
    ].join("\n"),
  )
  expect(await Bun.file(join(app.root, ".hamur/types/hamur.d.ts")).text()).toContain(
    `/// <reference path="./functions.d.ts" />`,
  )
})

test("a page of a root with its own door keeps its route name in the app's program, with no import of its file", async () => {
  const app = await typegenApp(
    {
      "server/index.ts": "",
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/server/index.ts": "",
      "layers/base/app/pages/from-layer.ts": `export default () => "layer";`,
    },
    "use: [base()]",
    BASE,
  )
  const search = await Bun.file(join(app.root, ".hamur/types/search.d.ts")).text()
  expect(search).toContain(`"from-layer": Record<string, string | string[]>;`)
  expect(search).not.toContain("layers/base")
})

test("the load of a page of a root with its own door is unknown in the app's program, with no import of its file", async () => {
  const app = await typegenApp(
    {
      "server/index.ts": "",
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/server/index.ts": "",
      "layers/base/app/pages/from-layer.ts": `export default () => "layer";`,
      "layers/base/app/pages/from-layer.load.ts": `export const load = () => ({ a: 1 });`,
    },
    "use: [base()]",
    BASE,
  )
  const loaders = await Bun.file(join(app.root, ".hamur/types/loaders.d.ts")).text()
  expect(loaders).toContain(`"from-layer": unknown;`)
  expect(loaders).not.toContain("layers/base")
})

test("loaders.d.ts types a blocking = false load's data as a promise of its result, a page's and a layout's", async () => {
  const app = await typegenApp(
    {
      "app/pages/dash.ts": `export default () => "dash";`,
      "app/pages/dash.load.ts": `export const blocking = false;\nexport const load = async () => ({ stats: 1 });`,
      "app/pages/plain.ts": `export default () => "plain";`,
      "app/pages/plain.load.ts": `export const load = () => ({ a: 1 });`,
      "app/layouts/side.ts": `export default () => "side";`,
      "app/layouts/side.load.ts": `export const blocking = false;\nexport const load = () => ({ b: 1 });`,
    },
    "",
  )
  const loaders = await Bun.file(join(app.root, ".hamur/types/loaders.d.ts")).text()
  expect(loaders).toContain(`"dash": Promise<Awaited<ReturnType<typeof import("../../app/pages/dash.load")["load"]>>>;`)
  expect(loaders).toContain(`"plain": Awaited<ReturnType<typeof import("../../app/pages/plain.load")["load"]>>;`)
  expect(loaders).toContain(
    `"layout:side": Promise<Awaited<ReturnType<typeof import("../../app/layouts/side.load")["load"]>>>;`,
  )
})

test("routes.d.ts gives each page, GET server route, public file and proxy or redirect rule its path, and none with typescript.typedPaths false", async () => {
  const server = [
    `import { defineHandler } from "hamur/server";`,
    `export const item = defineHandler({ route: "/api/items/:id", method: "GET", handler: () => 1 });`,
    `export const create = defineHandler({ route: "/api/items", method: "POST", handler: () => 1 });`,
    `export const any = defineHandler({ route: "/api/any", method: "*", raw: true, handler: () => 1 });`,
    "",
  ].join("\n")
  const page = `export default () => "x";`
  const app = await typegenApp(
    {
      "app/pages/blog/[slug].ts": page,
      "app/pages/docs/[...path].ts": page,
      "app/pages/opt/[[id]].ts": page,
      "server/items.ts": server,
      "server/index.ts": `export { any, create, item } from "./items.ts";\n`,
      "public/favicon.ico": "x",
      "public/files/a `${b}`.txt": "x",
    },
    `app: { linkProtocols: ["https", "web+hamur"] }, routeRules: { "/old/**": { redirect: "/blog/**" }, "/ext/*/x": { proxy: "https://x.test/**" }, "/**": { headers: { a: "1" } } }`,
  )
  const routes = await Bun.file(join(app.root, ".hamur/types/routes.d.ts")).text()
  const block = (name: string) =>
    routes.slice(
      routes.indexOf(`  interface ${name} {`),
      routes.indexOf("  }", routes.indexOf(`  interface ${name} {`)) + 3,
    )
  expect(block("HamurRoutePaths")).toBe(
    [
      "  interface HamurRoutePaths {",
      '    "blog-slug": `/blog/${string}`;',
      '    "docs-path": `/docs/${string}`;',
      '    "index": `/`;',
      '    "opt-id": `/opt` | `/opt/${string}`;',
      '    "server /api/any": `/api/any`;',
      '    "server /api/items/:id": `/api/items/${string}`;',
      '    "public /favicon.ico": `/favicon.ico`;',
      '    "public /files/a `${b}`.txt": `/files/a \\`\\${b}\\`.txt`;',
      '    "proxy /ext/*/x": `/ext/${string}/x`;',
      '    "redirect /old/**": `/old` | `/old/${string}`;',
      "  }",
    ].join("\n"),
  )
  expect(block("HamurLinkProtocols")).toBe(
    ["  interface HamurLinkProtocols {", '    "https": true;', '    "web+hamur": true;', "  }"].join("\n"),
  )
  await createContext({ rootDir: app.root, overrides: { typescript: { typedPaths: false } } })
  const untyped = await Bun.file(join(app.root, ".hamur/types/routes.d.ts")).text()
  expect(untyped).toContain(`"blog-slug": { slug: string };`)
  expect(untyped).not.toContain("HamurRoutePaths")
  expect(untyped).not.toContain("HamurLinkProtocols")
})

test("an escaped page name gives a literal URL type, an optional param with text or before a segment gives its two URLs, and no name or param type holds the escape", async () => {
  const page = `export default () => "x";`
  const app = await typegenApp(
    {
      "app/pages/smileys/[x+3a]-[x+29].ts": page,
      "app/pages/[[lang]]-docs.ts": page,
      "app/pages/[[lang]]/about.ts": page,
      "app/pages/t/[x+3a][name].ts": page,
    },
    "",
  )
  const routes = await Bun.file(join(app.root, ".hamur/types/routes.d.ts")).text()
  expect(routes).toContain('    "smileys-x+3a-x+29": `/smileys/:-)`;')
  expect(routes).toContain('    "lang-docs": `/docs` | `/${string}-docs`;')
  expect(routes).toContain('    "lang-about": `/${string}/about` | `/about`;')
  expect(routes).toContain('    "t-x+3aname": `/t/:${string}`;')
  await createContext({ rootDir: app.root, overrides: { typescript: { typedPaths: false } } })
  const untyped = await Bun.file(join(app.root, ".hamur/types/routes.d.ts")).text()
  expect(untyped).toContain('"smileys-x+3a-x+29": {};')
  expect(untyped).toContain('"lang-docs": { lang?: string };')
  expect(untyped).toContain('"lang-about": { lang?: string };')
  expect(untyped).toContain('"t-x+3aname": { name: string };')
})

test("routes.d.ts names each layout of the app, its layers and modules, and no middleware; none writes no interface", async () => {
  const fn = `export default () => {};`
  const app = await createApp(
    {
      "app/pages/index.ts": fn,
      "app/layouts/default.ts": fn,
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/app/layouts/admin.ts": fn,
      "app/middleware/myAuth.ts": fn,
    },
    config("use: [base()]", BASE),
  )
  apps.push(app)
  const module = defineModule({
    setup() {
      addLayout({ name: "wide", file: "/module/wide.ts" })
      addRouteMiddleware({ path: "/module/count.ts", global: true })
    },
  })
  await createContext({ rootDir: app.root, overrides: { use: [module()] } })
  const routes = await Bun.file(join(app.root, ".hamur/types/routes.d.ts")).text()
  const block = (name: string) =>
    routes.slice(
      routes.indexOf(`  interface ${name} {`),
      routes.indexOf("  }", routes.indexOf(`  interface ${name} {`)) + 3,
    )
  expect(block("HamurLayouts")).toBe(
    ["  interface HamurLayouts {", '    "default": true;', '    "admin": true;', '    "wide": true;', "  }"].join("\n"),
  )
  expect(routes).not.toContain("Middleware")
  const bare = await typegenApp({}, "")
  const none = await Bun.file(join(bare.root, ".hamur/types/routes.d.ts")).text()
  expect(none).not.toContain("HamurLayouts")
})

test("a module's files are typed from the declarations its package's types condition names, or from their sources when it names none", async () => {
  const published = "node_modules/@acme/published"
  const workspace = "node_modules/@acme/workspace"
  const module = (name: string, setup: string) =>
    `import { addAppPlugin, addServer, addTask, defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "${name}" }, setup() { ${setup} } });\n`
  const task = `import { defineTask } from "hamur/server";\nexport default defineTask({ run: () => 1 });\n`
  const sources: Record<string, string> = {
    "src/module.ts": module(
      "published",
      `addServer(import.meta.dir + "/server/door.ts"); addTask({ name: "published:run", file: import.meta.dir + "/server/task.ts" }); addAppPlugin(import.meta.dir + "/runtime/plugin.ts");`,
    ),
    "src/server/door.ts": `export { ping } from "./ping.ts";\n`,
    "src/server/ping.ts": `import { defineHandler } from "hamur/server";\nexport const ping = defineHandler({ route: "/_acme/ping", method: "GET", handler: () => "pong" });\n`,
    "src/server/task.ts": task,
    "src/runtime/plugin.ts": `import { definePlugin } from "hamur/app";\nexport default definePlugin(() => {});\n`,
  }
  const files: Record<string, string> = {
    [`${published}/package.json`]: JSON.stringify({
      name: "@acme/published",
      type: "module",
      exports: {
        ".": {
          types: "./dist/types/src/module.d.ts",
          bun: "./src/module.ts",
          "hamur-source": "./src/module.ts",
          node: "./dist/src/module.js",
          default: "./src/module.ts",
        },
      },
    }),
    [`${workspace}/package.json`]: JSON.stringify({
      name: "@acme/workspace",
      type: "module",
      exports: { ".": "./src/module.ts" },
    }),
    [`${workspace}/src/module.ts`]: module(
      "workspace",
      `addTask({ name: "workspace:run", file: import.meta.dir + "/task.ts" });`,
    ),
    [`${workspace}/src/task.ts`]: task,
    [`${workspace}/dist/types/src/task.d.ts`]: "declare const _default: unknown;\nexport default _default;\n",
  }
  for (const [path, text] of Object.entries(sources)) {
    files[`${published}/${path}`] = text
    files[`${published}/dist/types/${path.replace(/\.ts$/, ".d.ts")}`] = "export {};\n"
  }
  const app = await createApp(
    files,
    `import published from "@acme/published";\nimport workspace from "@acme/workspace";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [published(), workspace()] }));`,
  )
  apps.push(app)
  await createContext({ rootDir: app.root })
  const written = new Map<string, string>()
  for (const dir of [".hamur/types", ".hamur/types-server", ".hamur/types-shared"])
    for (const name of await readdir(join(app.root, dir), { recursive: true }).catch(() => []))
      if (name.endsWith(".ts")) written.set(`${dir}/${name}`, await Bun.file(join(app.root, dir, name)).text())
  const tasks = written.get(".hamur/types/tasks.d.ts")!
  expect(tasks).toContain(
    `"published:run": TaskTypes<typeof import("../../${published}/dist/types/src/server/task").default>;`,
  )
  expect(tasks).toContain(`"workspace:run": TaskTypes<typeof import("../../${workspace}/src/task").default>;`)
  expect(written.get(".hamur/types/functions.d.ts")).toContain(
    `import("../../${published}/dist/types/src/server/ping")`,
  )
  expect(written.get(".hamur/types/plugins.d.ts")).toContain(`from "../../${published}/dist/types/src/runtime/plugin";`)
  expect([...written].filter(([, text]) => text.includes(`${published}/src`)).map(([file]) => file)).toEqual([])
})

test("typescript.strict and typescript.tsConfig reach .hamur/tsconfig.json and the four contexts; prepare:types changes a context before it is written", async () => {
  const hook = `hooks: { "prepare:types": (contexts) => { contexts.shared.include.push("../extra"); contexts.app.compilerOptions.types.push("node"); globalThis.__hamurContexts = Object.keys(contexts); } }`
  const app = await typegenApp(
    {},
    `typescript: { strict: false, tsConfig: { noUnusedLocals: true, lib: ["ESNext"], paths: { "$lib/*": ["../lib/*"] }, rootDirs: ["../gen"] } }, ${hook}`,
  )
  const read = async (file: string) =>
    (await Bun.file(join(app.root, ".hamur", file)).json()) as {
      compilerOptions: Record<string, unknown>
      include: string[]
    }
  expect((globalThis as { __hamurContexts?: string[] }).__hamurContexts).toEqual(["app", "server", "shared", "node"])
  for (const file of [
    "tsconfig.json",
    "tsconfig.app.json",
    "tsconfig.server.json",
    "tsconfig.shared.json",
    "tsconfig.node.json",
  ]) {
    const { compilerOptions } = await read(file)
    expect([file, compilerOptions.strict, compilerOptions.noUnusedLocals, compilerOptions.lib]).toEqual([
      file,
      false,
      true,
      ["ESNext"],
    ])
    const paths = compilerOptions.paths as Record<string, string[] | undefined>
    expect([file, paths["$lib/*"], paths["~/*"], paths["@/*"], paths["#shared/*"], paths["#hamur/*"]]).toEqual([
      file,
      ["../lib/*"],
      undefined,
      undefined,
      undefined,
      ["./*"],
    ])
    expect([file, compilerOptions.rootDirs]).toEqual([
      file,
      file === "tsconfig.json" || file === "tsconfig.app.json" ? ["..", "./types/pages", "../gen"] : ["../gen"],
    ])
  }
  expect((await read("tsconfig.shared.json")).include).toEqual(["../shared", "./types-shared", "../extra"])
  expect((await read("tsconfig.app.json")).compilerOptions.types).toEqual(["bun", "node"])
  expect((await read("tsconfig.json")).compilerOptions.types).toEqual(["bun"])
  expect((await read("tsconfig.server.json")).compilerOptions.types).toEqual(["bun"])
  expect((await readdir(join(app.root, ".hamur/types-server"))).sort()).toEqual(["hamur.d.ts"])
  expect(await Bun.file(join(app.root, ".hamur/types-server/hamur.d.ts")).text()).not.toContain("imports.d.ts")
  expect(await Bun.file(join(app.root, ".hamur/types-shared/env.d.ts")).text()).toContain(
    "    readonly prerender?: boolean;\n    readonly worker: boolean;\n    readonly env: ImportMetaEnv;\n  }",
  )
  expect(await Bun.file(join(app.root, ".hamur/types/env.d.ts")).text()).not.toContain("readonly env:")
  expect(await Bun.file(join(app.root, ".hamur/types/env.d.ts")).text()).toContain(
    "glob<T = unknown>(patterns: string | string[], options: HamurGlobOptions & { eager: true }): Record<string, T>;",
  )
})

test("typegen writes no imports.d.ts in either context and removes any stray file in types/ and types-server/", async () => {
  const app = await typegenApp(
    {
      "app/utils/hello.ts": `export const hello = () => "hi";`,
      "app/composables/useGreeting.ts": `export const useGreeting = () => "hi";`,
      "server/utils/clock.ts": `export const now = () => 1;`,
    },
    "",
  )
  expect(await types(app)).not.toContain("imports.d.ts")

  await Bun.write(join(app.root, ".hamur/types/old.d.ts"), "export {};\n")
  await Bun.write(
    join(app.root, ".hamur/types/imports.d.ts"),
    "export {};\ndeclare global {\n  const hello: () => string;\n}\n",
  )
  await mkdir(join(app.root, ".hamur/types/keep"), { recursive: true })
  await Bun.write(join(app.root, ".hamur/types/keep/inner.d.ts"), "export {};\n")
  await Bun.write(
    join(app.root, ".hamur/types-server/imports.d.ts"),
    "export {};\ndeclare global {\n  const now: () => number;\n}\n",
  )
  await Bun.write(join(app.root, ".hamur/types-server/old.d.ts"), "export {};\n")
  await createContext({ rootDir: app.root })

  expect(await types(app)).toEqual([
    "assets.d.ts",
    "config.d.ts",
    "env.d.ts",
    "errors.d.ts",
    "fetch-routes.d.ts",
    "functions.d.ts",
    "hamur.d.ts",
    "keep",
    "loaders.d.ts",
    "markdown.d.ts",
    "pages",
    "plugins.d.ts",
    "routes.d.ts",
    "search.d.ts",
    "server.d.ts",
    "tasks.d.ts",
  ])
  expect(await Bun.file(join(app.root, ".hamur/types/keep/inner.d.ts")).exists()).toBe(true)
  expect(await Bun.file(join(app.root, ".hamur/types/hamur.d.ts")).text()).not.toContain("imports.d.ts")
  expect((await readdir(join(app.root, ".hamur/types-server"))).sort()).toEqual(["hamur.d.ts"])
  expect(await Bun.file(join(app.root, ".hamur/types-server/hamur.d.ts")).text()).not.toContain("imports.d.ts")
})

test("graphql.d.ts survives a schema with errors while server.graphql is on and goes when it is off", async () => {
  const schema = join("server/graphql/schema.graphql")
  const app = await typegenApp({ [schema]: "type Query { hello: String }\n" }, "server: { graphql: true }")
  expect(await types(app)).toContain("graphql.d.ts")

  await app.write(schema, "type Query { hello: \n")
  await createContext({ rootDir: app.root, dev: true })
  expect(await types(app)).toContain("graphql.d.ts")

  await createContext({ rootDir: app.root, dev: true, overrides: { server: { graphql: false } } })
  const left = await types(app)
  expect(left).not.toContain("graphql.d.ts")
  expect(left).not.toContain("graphql-operations.d.ts")
})

test("assets.d.ts declares each build.assetsInclude entry as a string module", async () => {
  const app = await typegenApp({}, `build: { assetsInclude: ["glb", "png"] }`)
  const assets = await Bun.file(join(app.root, ".hamur/types/assets.d.ts")).text()
  expect(assets).toContain(`declare module "*.glb" {\n  const url: string;\n  export default url;\n}`)
  expect(assets.match(/declare module "\*\.png"/g)).toHaveLength(1)
})

test("assets.d.ts declares every asset extension and *.css as an ambient module, and hamur.d.ts references it after env.d.ts", async () => {
  const app = await typegenApp({}, "")
  const assets = await Bun.file(join(app.root, ".hamur/types/assets.d.ts")).text()
  for (const extension of ASSET_EXTENSIONS)
    expect(assets).toContain(`declare module "*.${extension}" {\n  const url: string;\n  export default url;\n}`)
  expect(assets).toContain(`declare module "*.css";`)
  for (const query of ["raw", "url", "inline"])
    expect(assets).toContain(`declare module "*?${query}" {\n  const text: string;\n  export default text;\n}`)
  expect(assets).toContain(
    `declare module "*?meta" {\n  const meta: import("hamur").ImageMeta;\n  export default meta;\n}`,
  )
  expect(assets).toContain(
    `declare module "*?script" {\n  const script: import("hamur/app").PageScript;\n  export default script;\n}`,
  )
  expect(assets).toContain(`declare module "*?placeholder" {\n  const url: string;\n  export default url;\n}`)
  expect(assets).toContain(
    `declare module "*?worker" {\n  const W: { new (options?: WorkerOptions): Worker };\n  export default W;\n}`,
  )
  expect(assets).toContain(
    `declare module "*?sharedworker" {\n  const W: { new (options?: string | WorkerOptions): SharedWorker };\n  export default W;\n}`,
  )
  expect(assets).not.toContain("?component")
  expect(assets).not.toMatch(/^(import|export)\b/m)
  const references = (await Bun.file(join(app.root, ".hamur/types/hamur.d.ts")).text()).trim().split("\n")
  expect(references.indexOf(`/// <reference path="./assets.d.ts" />`)).toBe(
    references.indexOf(`/// <reference path="./env.d.ts" />`) + 1,
  )
})

test("fetch-routes.d.ts keys HamurAppRoutes by exact URL, then lists the dynamic routes as path segments in the order the router tries them", async () => {
  const handler = (value: string) => `export default () => (${value});`
  const app = await typegenApp(
    {
      "POST /api/posts": handler(`{ created: true }`),
      "GET /api/posts/:id": handler(`{ id: 1 }`),
      "GET /api/posts/new": handler(`{ draft: true }`),
      "/api/search": handler(`{ results: [] }`),
      "GET /files/**:path": handler(`{ file: 1 }`),
      "GET /docs/:lang?": handler(`{ docs: 1 }`),
      "GET /feeds/:name.xml": handler(`{ feed: 1 }`),
    },
    "",
  )
  const server = await Bun.file(join(app.root, ".hamur/types/fetch-routes.d.ts")).text()
  const exact = [...server.matchAll(/^ {4}"([^"]+)": \{ (.*) \};$/gm)].map((match) => [
    match[1],
    [...match[2]!.matchAll(/(?:^|; )"([^"]+)": \{ data/g)].map((method) => method[1]),
  ])
  expect(exact).toEqual([
    ["/api/posts", ["POST"]],
    ["/api/posts/new", ["GET"]],
    ["/api/search", ["*"]],
    ["/docs", ["GET"]],
  ])
  const dynamic = [...server.matchAll(/^ {6}\{ path: (.*?); methods: \{ "([^"]+)"/gm)].map((match) => [
    match[1],
    match[2],
  ])
  expect(dynamic).toEqual([
    ['["api", "posts", string]', "GET"],
    ['["feeds", `${string}.xml`]', "GET"],
    ['["docs", string]', "GET"],
    ['["files", string, ...string[]]', "GET"],
  ])
})

test("fetch-routes.d.ts splits the dynamic routes into chunks of 500, so a lookup stays under the recursion limit", async () => {
  const files: Record<string, string> = {}
  for (let index = 0; index < 501; index++) files[`GET /r${index}/:id`] = `export default () => (${index});`
  const app = await typegenApp(files, "")
  const server = await Bun.file(join(app.root, ".hamur/types/fetch-routes.d.ts")).text()
  const chunks = server.split("\n").filter((line) => line === "    [").length
  expect(chunks).toBe(2)
  expect([...server.matchAll(/^ {6}\{ path:/gm)].length).toBe(501)
})

test("providedKeys reads the top-level keys of a provide literal: shorthand, quoted and method entries, not nested ones", () => {
  expect(
    providedKeys(
      `export default definePlugin(() => ({ provide: { track, "a-b": 1, run() { return { inner: 1 }; }, list: [{ x: 1 }], k: { nested: 1 } } }));`,
    ),
  ).toEqual(["track", "a-b", "run", "list", "k"])
  expect(providedKeys(`export default definePlugin(() => {})`)).toEqual([])
})

test("declaredPluginName reads the name literal of the exported plugin object, not a nested one", () => {
  expect(declaredPluginName(`export default definePlugin({ order: 1, name: "analytics", setup() {} });`)).toBe(
    "analytics",
  )
  expect(declaredPluginName(`export default definePlugin<{}>({\n  name: 'a-b',\n})`)).toBe("a-b")
  expect(declaredPluginName(`export default { setup() { return { provide: { name: "x" } }; } };`)).toBeUndefined()
  expect(declaredPluginName(`export default definePlugin(() => ({ provide: { name: "x" } }));`)).toBeUndefined()
  expect(declaredPluginName(`export default definePlugin({ name: pick(), setup() {} });`)).toBeUndefined()
})

test("plugins.d.ts names each plugin: its name literal, else its file name without the side; none gives an empty module", async () => {
  const app = await typegenApp(
    {
      "app/plugins/auth.ts": `export default { name: "session", setup() {} };`,
      "app/plugins/analytics.client.ts": `export default () => {};`,
    },
    "",
  )
  const text = await Bun.file(join(app.root, ".hamur/types/plugins.d.ts")).text()
  expect(text).toContain(`    "session": true;`)
  expect(text).toContain(`    "analytics": true;`)
  expect(text).not.toContain(`"auth"`)
})

test("plugins.d.ts imports every plugin file and extends HamurAppProvides; none gives an empty module; a provided context key fails with the plugin and key", async () => {
  const none = await typegenApp({}, "")
  expect(await Bun.file(join(none.root, ".hamur/types/plugins.d.ts")).text()).toBe("export {};\n")
  const app = await typegenApp(
    {
      "app/plugins/a.ts": `export default () => ({ provide: { track: 1 } });`,
      "app/plugins/b.client.ts": `export default () => {};`,
    },
    "",
  )
  expect(await Bun.file(join(app.root, ".hamur/types/plugins.d.ts")).text()).toBe(
    [
      `import type { ProvidesOf } from "hamur/app";`,
      `import type plugin_0 from "../../app/plugins/a";`,
      `import type plugin_1 from "../../app/plugins/b.client";`,
      `declare module "hamur/app" {`,
      `  interface HamurAppProvides extends ProvidesOf<typeof plugin_0>, ProvidesOf<typeof plugin_1> {}`,
      `  interface HamurPluginNames {`,
      `    "a": true;`,
      `    "b": true;`,
      `  }`,
      "}",
      "",
    ].join("\n"),
  )
  const bad = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "app/plugins/bad.ts": `export default () => ({ provide: { head: 1 } });`,
    },
    config(""),
  )
  apps.push(bad)
  await expect(createContext({ rootDir: bad.root })).rejects.toThrow(`App plugin "bad" provides "head"`)
})

const REPO = join(import.meta.dir, "../../../..")
const PAGE = `export default () => "page";`

async function tsc(app: FakeApp, project: string) {
  // tsc names files by their real path, relative to cwd; on macOS tmpdir() is under /var, a symlink to /private/var.
  const root = await realpath(app.root)
  const child = Bun.spawn([join(REPO, "node_modules/.bin/tsc"), "-p", join(root, ".hamur", project)], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  })
  const output = await new Response(child.stdout).text()
  return {
    code: await child.exited,
    errors: output
      .split("\n")
      .filter((line) => line.includes("error TS"))
      .map((line) => line.replace(/^(\S+)\((\d+),\d+\): error (TS\d+).*$/, "$1:$2 $3")),
  }
}

test("a route types file per page under types/pages; a deleted page's file and the directories it emptied go, nothing else; an unchanged file is not rewritten; a page's edit is read again", async () => {
  const app = await typegenApp(
    {
      "app/pages/blog.ts": PAGE,
      "app/pages/blog/[slug].ts": PAGE,
      "app/pages/docs/deep/[[id]].ts": PAGE,
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/app/pages/from-layer.ts": PAGE,
    },
    "use: [base()]",
    BASE,
  )
  const types = join(app.root, ".hamur/types/pages")
  const pages = join(types, "app/pages")
  const slug = join(pages, "blog/+types/[slug].d.ts")
  expect(await Bun.file(slug).text()).toContain(
    `  type Matches = readonly [{ name: "blog"; params: {}; data: LoaderData<"blog"> | undefined }, { name: "blog-slug"; params: Params; data: LoaderData<"blog-slug"> | undefined }];\n`,
  )
  expect(await Bun.file(join(pages, "docs/deep/+types/[[id]].d.ts")).text()).toContain(
    `  type Params = { id?: string };\n`,
  )
  expect(await Bun.file(join(types, "layers/base/app/pages/+types/from-layer.d.ts")).exists()).toBe(true)
  expect(JSON.parse(await Bun.file(join(app.root, ".hamur/tsconfig.json")).text()).compilerOptions.rootDirs).toEqual([
    "..",
    "./types/pages",
  ])

  await Bun.write(join(types, "notes.txt"), "mine")
  await mkdir(join(types, "empty"), { recursive: true })
  await utimes(slug, new Date(0), new Date(0))
  await rm(join(app.root, "app/pages/docs"), { recursive: true })
  const hamur = await createContext({ rootDir: app.root })
  expect((await readdir(pages)).sort()).toEqual(["+types", "blog"])
  expect((await readdir(types)).sort()).toEqual(["app", "empty", "layers", "notes.txt"])
  expect((await stat(slug)).mtimeMs).toBe(0)

  await app.write("app/pages/blog/[slug].ts", `export type Errors = { 404: {} };\n${PAGE}`)
  await writePageTypes(hamur)
  expect(await Bun.file(slug).text()).toContain(`  type Errors = import("../[slug].ts").Errors;\n`)
})

test("ParentData follows the inherited meta.layout: tsc passes the right uses and fails the wrong ones", async () => {
  const app = await typegenApp(
    {
      "server/index.ts": "",
      "app/layouts/default.ts": PAGE,
      "app/layouts/default.load.ts": `export const load = () => ({ theme: 1 });`,
      "app/layouts/alt.ts": PAGE,
      "app/layouts/alt.load.ts": `export const load = () => ({ user: "u" });`,
      "app/pages/shop.ts": `export const meta = { layout: "alt" };\n${PAGE}`,
      "app/pages/shop/item.ts": PAGE,
      "app/pages/plain.ts": `const gallery = { layout: "masonry" };\nexport default () => gallery;`,
      "app/pages/off.ts": `export const meta = { layout: false };\n${PAGE}`,
      "app/pages/off/child.ts": PAGE,
      "app/pages/blog.ts": PAGE,
      "app/pages/blog.load.ts": `export const load = () => ({ posts: 1 });`,
      "app/pages/blog/[slug].ts": PAGE,
    },
    "",
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  const header = [
    `import type { Route as Item } from "../pages/shop/+types/item";`,
    `import type { Route as Plain } from "../pages/+types/plain";`,
    `import type { Route as Child } from "../pages/off/+types/child";`,
    `import type { Route as Slug } from "../pages/blog/+types/[slug]";`,
  ]
  await app.write(
    "app/checks/ok.ts",
    [
      ...header,
      `export const item = (async (ctx) => (await ctx.parent())?.user.toUpperCase()) satisfies Item.Load;`,
      `export const plain = (async (ctx) => (await ctx.parent())?.theme) satisfies Plain.Load;`,
      `export const child = (async (ctx) => { const none: undefined = await ctx.parent(); return none; }) satisfies Child.Load;`,
      `export const slug = (async (ctx) => (await ctx.parent())?.posts) satisfies Slug.Load;`,
      "",
    ].join("\n"),
  )
  await app.write(
    "app/checks/wrong.ts",
    [
      ...header,
      `export const item = (async (ctx) => (await ctx.parent())?.theme) satisfies Item.Load;`,
      `export const child = (async (ctx) => (await ctx.parent())?.theme) satisfies Child.Load;`,
      `export const slug = (async (ctx) => (await ctx.parent())?.user) satisfies Slug.Load;`,
      "",
    ].join("\n"),
  )
  expect(await tsc(app, "tsconfig.json")).toEqual({
    code: 1,
    errors: ["app/checks/wrong.ts:5 TS2339", "app/checks/wrong.ts:6 TS2339", "app/checks/wrong.ts:7 TS2339"],
  })
}, 60_000)

test("Errors follows the page's export, rootDirs no layer root: tsc passes the right uses and fails the wrong ones", async () => {
  const outer = await realpath(await mkdtemp(join(tmpdir(), "hamur-outer-")))
  try {
    for (const [file, text] of Object.entries({
      "hamur.config.ts": `import { defineConfig } from ${JSON.stringify(join(REPO, "packages/hamur/src/index.ts"))};\nexport default defineConfig(() => ({ name: "outer" }));`,
      "server/index.ts": "",
      "app/pages/outer-page.ts": `import type { Route } from "./+types/outer-page";\nexport const name: Route.Name = "outer-page";\n${PAGE}`,
    }))
      await Bun.write(join(outer, file), text)
    const app = await typegenApp(
      {
        "server/index.ts": "",
        "app/pages/errors.ts": `export interface Errors { 404: { slug: string } }\n${PAGE}`,
        "app/pages/commented.ts": `// export type Errors = { 404: {} };\n${PAGE}`,
        "app/pages/over.ts": `import { helper } from "../utils/helper";\nexport default () => helper;`,
        "layers/base/hamur.config.ts":
          "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
        "layers/base/server/index.ts": "",
        "layers/base/app/utils/helper.ts": `export const helper = "h";`,
        "layers/base/app/pages/from-layer.ts": `import type { Route } from "./+types/from-layer";\nexport const name: Route.Name = "from-layer";\n${PAGE}`,
      },
      "use: [base(), outer()]",
      `${BASE}import outer from ${JSON.stringify(join(outer, "hamur.config.ts"))};\n`,
    )
    await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
    await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
    const header = [
      `import type { Route as Errs } from "../pages/+types/errors";`,
      `import type { Route as Commented } from "../pages/+types/commented";`,
    ]
    await app.write(
      "app/checks/ok.ts",
      [
        ...header,
        `export const status: Errs.Errors[404]["slug"] = "x";`,
        `export const nothing: Commented.Errors = {};`,
        "",
      ].join("\n"),
    )
    await app.write(
      "app/checks/wrong.ts",
      [
        ...header,
        `export const status: Errs.Errors[404]["nope"] = "x";`,
        `export const declared: Commented.Errors[404] = {};`,
        "",
      ].join("\n"),
    )
    expect(await tsc(app, "tsconfig.json")).toEqual({
      code: 1,
      errors: ["app/checks/wrong.ts:3 TS2339", "app/checks/wrong.ts:4 TS2339", "app/pages/over.ts:1 TS2307"],
    })
    expect(await tsc(app, "tsconfig.layers-base.json")).toEqual({ code: 0, errors: [] })
    expect(await tsc(app, "tsconfig.layers-outer.json")).toEqual({ code: 0, errors: [] })
    await app.write(
      "layers/base/app/pages/from-layer.ts",
      `import type { Route } from "./+types/from-layer";\nexport const name: Route.Name = "nope";\n${PAGE}`,
    )
    expect((await tsc(app, "tsconfig.layers-base.json")).errors).toEqual([
      "layers/base/app/pages/from-layer.ts:2 TS2322",
    ])
    await Bun.write(
      join(outer, "app/pages/outer-page.ts"),
      `import type { Route } from "./+types/outer-page";\nexport const name: Route.Name = "nope";\n${PAGE}`,
    )
    const wrongOuter = (await tsc(app, "tsconfig.layers-outer.json")).errors
    expect(wrongOuter).toHaveLength(1)
    expect(wrongOuter[0]).toEndWith("app/pages/outer-page.ts:2 TS2322")
  } finally {
    await rm(outer, { recursive: true, force: true })
  }
}, 60_000)

test("ParentData follows the route rules' appLayout when meta.layout sets none, every layout a dynamic page may get", async () => {
  const app = await typegenApp(
    {
      "server/index.ts": "",
      "app/layouts/default.ts": PAGE,
      "app/layouts/default.load.ts": `export const load = () => ({ theme: 1 });`,
      "app/layouts/alt.ts": PAGE,
      "app/layouts/alt.load.ts": `export const load = () => ({ user: "u" });`,
      "app/pages/admin/settings.ts": PAGE,
      "app/pages/admin/own.ts": `export const meta = { layout: "default" };\n${PAGE}`,
      "app/pages/admin/[id].ts": PAGE,
      "app/pages/plain.ts": PAGE,
      "app/pages/[...slug].ts": PAGE,
    },
    `routeRules: { "/admin/**": { appLayout: "alt" }, "/docs/**": { appLayout: false } }`,
  )
  const pages = join(app.root, ".hamur/types/pages/app/pages")
  const parentData = async (file: string) =>
    (await Bun.file(join(pages, file)).text()).match(/ {2}type ParentData = (.*);\n/)?.[1]
  expect(await parentData("admin/+types/settings.d.ts")).toBe(`LoaderData<"layout:alt"> | undefined`)
  expect(await parentData("admin/+types/own.d.ts")).toBe(`LoaderData<"layout:default"> | undefined`)
  expect(await parentData("admin/+types/[id].d.ts")).toBe(
    `LoaderData<"layout:default"> | LoaderData<"layout:alt"> | undefined`,
  )
  expect(await parentData("+types/plain.d.ts")).toBe(`LoaderData<"layout:default"> | undefined`)
  expect(await parentData("+types/[...slug].d.ts")).toBe(
    `LoaderData<"layout:default"> | LoaderData<"layout:alt"> | undefined`,
  )
})

test("entries.ts types each entries export against its route's params, a nested child against its own params, and a wrong key fails tsc", async () => {
  const app = await typegenApp(
    {
      "app/pages/blog/[slug].ts": PAGE,
      "app/pages/blog/[slug].load.ts": `export const entries = () => [{ slug: "a" }];\n`,
      "app/pages/shop/[shop].ts": PAGE,
      "app/pages/shop/[shop].load.ts": `export const entries = () => [{ shop: "x" }];\n`,
      "app/pages/shop/[shop]/[item].ts": PAGE,
      "app/pages/shop/[shop]/[item].load.ts": `export const entries = ({ parent }: { parent?: { shop: string } }) => [{ item: parent!.shop }];\n`,
    },
    "",
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  const text = await Bun.file(join(app.root, ".hamur/types/entries.ts")).text()
  expect(text).toContain(`satisfies Entries<"blog-slug">;`)
  expect(text).toMatch(/satisfies Entries<"[^"]+", "[^"]+">;/)
  expect(await Bun.file(join(app.root, ".hamur/types/hamur.d.ts")).text()).not.toContain("entries.ts")
  expect(await tsc(app, "tsconfig.json")).toEqual({ code: 0, errors: [] })
  await app.write("app/pages/blog/[slug].load.ts", `export const entries = () => [{ slg: "a" }];\n`)
  await createContext({ rootDir: app.root })
  const wrong = await tsc(app, "tsconfig.json")
  expect(wrong.code).toBeGreaterThan(0)
  expect(wrong.errors).toHaveLength(1)
  expect(wrong.errors[0]).toStartWith(".hamur/types/entries.ts:")
}, 60_000)

test("a location is a page by name, a path the app answers or a query: tsc refuses name with path, an unknown path and rewrite of a query", async () => {
  const uses = (lines: string[]) =>
    [
      `import { redirect, rewrite, type RouteLocation } from "hamur/app";`,
      "export const uses = () => [",
      ...lines,
      "];",
      "",
    ].join("\n")
  const app = await typegenApp(
    {
      "app/pages/blog/[slug].ts": PAGE,
      "app/pages/search.ts": PAGE,
      "app/links.ts": uses([
        `redirect({ name: "blog-slug", params: { slug: "a" }, query: { a: null, b: ["1", undefined] } }),`,
        `redirect({ path: "/search", query: { page: 2, tags: ["a"] }, hash: "top" }),`,
        `redirect({ path: "/blog/hello" }),`,
        `redirect({ query: { page: 2 } }),`,
        `rewrite({ path: "/search", query: { page: 2 } }),`,
        `({ query: { page: 2 } }) satisfies RouteLocation,`,
      ]),
    },
    "",
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  expect(await tsc(app, "tsconfig.json")).toEqual({ code: 0, errors: [] })
  await app.write(
    "app/links.ts",
    uses([
      `redirect({ name: "search", path: "/search" }),`,
      `redirect({ path: "/serach", query: { page: 2 } }),`,
      `redirect({ hash: "top" }),`,
      `rewrite({ query: { page: 2 } }),`,
      `redirect({ path: "/search" }),`,
    ]),
  )
  const wrong = await tsc(app, "tsconfig.json")
  expect(new Set(wrong.errors.map((error) => error.split(" ")[0]))).toEqual(
    new Set(["app/links.ts:3", "app/links.ts:4", "app/links.ts:5", "app/links.ts:6"]),
  )
}, 60_000)

test("the query of a named location is the input of the search schemas of its page and the pages above it", async () => {
  const uses = (lines: string[]) =>
    [`import { redirect } from "hamur/app";`, "export const uses = () => [", ...lines, "];", ""].join("\n")
  const page = (input: string) =>
    [
      `import type { StandardSchemaV1 } from "hamur/server";`,
      `export const search = {} as StandardSchemaV1<${input}, { ok: true }>;`,
      PAGE,
    ].join("\n")
  const app = await typegenApp(
    {
      "app/pages/about.ts": PAGE,
      "app/pages/list.ts": page("{ page?: number }"),
      "app/pages/list/[id].ts": page("{ tab?: string }"),
      "app/pages/list/[id]/raw.ts": PAGE,
      "app/pages/report.ts": page("{ year: number; range?: { min: number } }"),
      "app/links.ts": uses([
        `redirect({ name: "list", query: { page: 2 } }),`,
        `redirect({ name: "list" }),`,
        `redirect({ name: "list-id", params: { id: "1" }, query: { page: 2, tab: "a" } }),`,
        `redirect({ name: "list-id-raw", params: { id: "1" }, query: { page: 2 } }),`,
        `redirect({ name: "report", query: { year: 2026, range: { min: 1 } } }),`,
        `redirect({ name: "about", query: { any: 1 } }),`,
        `redirect("/list?pge=x"),`,
      ]),
    },
    "",
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  expect(await tsc(app, "tsconfig.json")).toEqual({ code: 0, errors: [] })
  await app.write(
    "app/links.ts",
    uses([
      `redirect({ name: "list", query: { page: "x" } }),`,
      `redirect({ name: "list", query: { pge: 2 } }),`,
      `redirect({ name: "report" }),`,
      `redirect({ name: "report", query: { range: { min: 1 } } }),`,
      `redirect({ name: "list-id", params: { id: "1" }, query: { page: "x" } }),`,
      `redirect({ name: "list", query: { page: 2 } }),`,
    ]),
  )
  const wrong = await tsc(app, "tsconfig.json")
  expect(new Set(wrong.errors.map((error) => error.split(" ")[0]))).toEqual(
    new Set([3, 4, 5, 6, 7].map((line) => `app/links.ts:${line}`)),
  )
}, 60_000)

test("Entries of a route with searchKeys types those keys beside the params, and a misspelt key fails tsc", async () => {
  const load = (entry: string) =>
    [
      `import type { Entries } from "hamur/app";`,
      `export const searchKeys = ["framework"];`,
      `export const load = () => ({});`,
      `export const entries = (() => [${entry}]) satisfies Entries<"docs-component">;`,
      "",
    ].join("\n")
  const app = await typegenApp(
    {
      "app/pages/docs/[component].ts": PAGE,
      "app/pages/docs/[component].load.ts": load(
        `{ component: "a", framework: "vue" }, { component: "b", framework: ["vue", "react"] }`,
      ),
    },
    "",
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  expect(await Bun.file(join(app.root, ".hamur/types/search.d.ts")).text()).toContain(
    `interface HamurSearchKeys {\n    "docs-component": "framework";`,
  )
  expect(await tsc(app, "tsconfig.json")).toEqual({ code: 0, errors: [] })
  await app.write("app/pages/docs/[component].load.ts", load(`{ component: "a", framewrk: "vue" }`))
  await createContext({ rootDir: app.root })
  const wrong = await tsc(app, "tsconfig.json")
  expect(wrong.code).toBeGreaterThan(0)
  expect(wrong.errors).toHaveLength(1)
  expect(wrong.errors[0]).toStartWith(".hamur/types/entries.ts:")
  await app.write("app/pages/docs/[component].load.ts", load(`{ component: "a", framework: 3 }`))
  await createContext({ rootDir: app.root })
  expect((await tsc(app, "tsconfig.json")).code).toBeGreaterThan(0)
}, 60_000)

test("entries.ts types the entries of a page, a list and a handler, against its params and the names its reads take, and a wrong key fails tsc", async () => {
  const listPage = (entry: string) =>
    [
      `import { read, searchParam } from "hamur/app";`,
      `import { getItem } from "#server";`,
      `export const entries = [${entry}];`,
      `export const reads = { item: read(getItem, { page: searchParam("page") }) };`,
      PAGE,
    ].join("\n")
  const handlers = (row: string) =>
    [
      `import { defineHandler, std } from "hamur/server";`,
      `export const getItem = defineHandler({ method: "GET", input: std.object({ page: std.optional(std.string()) }), handler: () => 1 });`,
      `export const listSlugs = defineHandler({ method: "GET", handler: async () => [${row}] });`,
      "",
    ].join("\n")
  const app = await typegenApp(
    {
      "app/pages/list/[id].ts": listPage(`{ id: "a" }, { id: "b", page: "2" }`),
      "app/pages/blog/[slug].ts": `import { listSlugs } from "#server";\nexport const entries = listSlugs;\n${PAGE}`,
      "server/items.ts": handlers(`{ slug: "a" }`),
      "server/index.ts": `export { getItem, listSlugs } from "./items.ts";\n`,
    },
    "",
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  expect(await Bun.file(join(app.root, ".hamur/types/search.d.ts")).text()).toContain(`"list-id": "page";`)
  expect(await tsc(app, "tsconfig.json")).toEqual({ code: 0, errors: [] })
  const wrong = async () => {
    const { code, errors } = await tsc(app, "tsconfig.json")
    expect(code).toBeGreaterThan(0)
    expect(errors.filter((error) => !error.startsWith(".hamur/types/entries.ts:"))).toEqual([])
  }
  await app.write("server/items.ts", handlers(`{ slg: "a" }`))
  await wrong()
  await app.write("server/items.ts", handlers(`{ slug: "a" }`))
  await app.write("app/pages/list/[id].ts", listPage(`{ id: "b", pge: "2" }`))
  await wrong()
}, 90_000)

test("entries.ts types the entries of a nested page, a handler's and a list, against its own params, and refuses one its parent's entries give", async () => {
  const handlers = (row: string) =>
    [
      `import { defineHandler } from "hamur/server";`,
      `export const listItems = defineHandler({ method: "GET", handler: ({ parent }: { parent?: { shop: string } }) => [${row}] });`,
      "",
    ].join("\n")
  const app = await typegenApp(
    {
      "app/pages/shop/[shop].ts": `export const entries = [{ shop: "x" }];\n${PAGE}`,
      "app/pages/shop/[shop]/[item].ts": `import { listItems } from "#server";\nexport const entries = listItems;\n${PAGE}`,
      "server/items.ts": handlers("{ item: parent!.shop }"),
      "server/index.ts": `export { listItems } from "./items.ts";\n`,
    },
    "",
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  expect(await Bun.file(join(app.root, ".hamur/types/entries.ts")).text()).toMatch(
    /satisfies EntryOf<Entries<"[^"]+", "[^"]+">>;/,
  )
  expect(await Bun.file(join(app.root, ".hamur/types/hamur.d.ts")).text()).not.toContain("entries.ts")
  expect(await tsc(app, "tsconfig.json")).toEqual({ code: 0, errors: [] })
  const wrong = async () => {
    const { code, errors } = await tsc(app, "tsconfig.json")
    expect(code).toBeGreaterThan(0)
    expect(errors.filter((error) => !error.startsWith(".hamur/types/entries.ts:"))).toEqual([])
  }
  await app.write("server/items.ts", handlers("{ item: parent!.shop, shop: parent!.shop }"))
  await wrong()
  await app.write("server/items.ts", handlers("{ item: parent!.shop }"))
  await app.write("app/pages/shop/[shop]/[item].ts", `export const entries = [{ item: "a", shop: "x" }];\n${PAGE}`)
  await wrong()
  await app.write("app/pages/shop/[shop]/[item].ts", `export const entries = [{ item: "a" }];\n${PAGE}`)
  expect(await tsc(app, "tsconfig.json")).toEqual({ code: 0, errors: [] })
}, 90_000)

test("the searchKeys check of entries.ts reads an array of entries, and refuses in a nested child a param its parent's entries give", async () => {
  const child = (entry: string) =>
    [
      `export const searchKeys = ["tab"];`,
      `export const load = () => ({});`,
      `export const entries = () => [${entry}];`,
      "",
    ].join("\n")
  const app = await typegenApp(
    {
      "app/pages/shop/[shop].ts": PAGE,
      "app/pages/shop/[shop].load.ts": `export const entries = () => [{ shop: "x" }];\n`,
      "app/pages/shop/[shop]/[item].ts": PAGE,
      "app/pages/shop/[shop]/[item].load.ts": child(`{ item: "a", tab: "info" }`),
    },
    "",
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  expect(await tsc(app, "tsconfig.json")).toEqual({ code: 0, errors: [] })
  await app.write("app/pages/shop/[shop]/[item].load.ts", child(`{ item: "a", shop: "x", tab: "info" }`))
  await createContext({ rootDir: app.root })
  const repeated = await tsc(app, "tsconfig.json")
  expect(repeated.errors).toHaveLength(1)
  expect(repeated.errors[0]).toStartWith(".hamur/types/entries.ts:")
  await app.write(
    "app/pages/shop/[shop]/[item].load.ts",
    [
      `export const searchKeys = ["tab"];`,
      `export const load = () => ({});`,
      `export const entries = [{ item: "a", tabb: "info" }];`,
      "",
    ].join("\n"),
  )
  await createContext({ rootDir: app.root })
  const listed = await tsc(app, "tsconfig.json")
  expect(listed.errors.filter((error) => error.startsWith(".hamur/types/entries.ts:"))).toHaveLength(2)
  const text = await Bun.file(join(app.root, ".hamur/types/entries.ts")).text()
  expect(text).toMatch(/entryKeys\d+: \[OtherKeys<typeof entries\d+, "item" \| "tab">\]/)
}, 60_000)

test("a .wasm file gets types/files/<path>/<name>.d.wasm.ts from its exports, reached through rootDirs; tsc types add as (a: number, b: number) => number and the ?init, ?module and ?url forms", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": [
        `import { add } from "../add.wasm";`,
        `import init from "../add.wasm?init";`,
        `import mod from "../add.wasm?module";`,
        `import url from "../add.wasm?url";`,
        `type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;`,
        `export const typed: Equals<typeof add, (a: number, b: number) => number> = true;`,
        `export const instance: Promise<WebAssembly.Instance> = init({});`,
        `export const compiled: WebAssembly.Module = mod;`,
        `export const href: string = url;`,
        `// @ts-expect-error add takes numbers`,
        `export const wrong = add("1", 2);`,
        `export default () => "home";`,
        "",
      ].join("\n"),
    },
    config(""),
  )
  apps.push(app)
  await Bun.write(join(app.root, "app/add.wasm"), addWasm())
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  await createContext({ rootDir: app.root })
  expect(await Bun.file(join(app.root, ".hamur/types/files/app/add.d.wasm.ts")).text()).toBe(
    "declare const __wasm0: (a: number, b: number) => number;\nexport { __wasm0 as add };\n",
  )
  const options = JSON.parse(await Bun.file(join(app.root, ".hamur/tsconfig.json")).text()).compilerOptions
  expect(options.rootDirs).toEqual(["..", "./types/pages", "./types/files"])
  expect(options.allowArbitraryExtensions).toBe(true)
  expect(
    JSON.parse(await Bun.file(join(app.root, ".hamur/tsconfig.server.json")).text()).compilerOptions.rootDirs,
  ).toEqual(["..", "./types/files"])
  expect(await tsc(app, "tsconfig.json")).toEqual({ code: 0, errors: [] })

  await rm(join(app.root, "app/add.wasm"))
  await app.write("app/pages/index.ts", `export default () => "home";\n`)
  await createContext({ rootDir: app.root })
  expect(await Bun.file(join(app.root, ".hamur/types/files/app/add.d.wasm.ts")).exists()).toBe(false)
  expect(JSON.parse(await Bun.file(join(app.root, ".hamur/tsconfig.json")).text()).compilerOptions.rootDirs).toEqual([
    "..",
    "./types/pages",
  ])
}, 60_000)

test("build.features writes the bun:bundle Registry and build.conditions sets customConditions per context", async () => {
  const app = await typegenApp(
    {},
    `build: { features: ["BETA", "DEBUG"], conditions: { client: ["custom"], server: ["workers"] } }`,
  )
  const features = await Bun.file(join(app.root, ".hamur/types/features.d.ts")).text()
  expect(features).toBe(
    `declare module "bun:bundle" {\n  interface Registry {\n    features: "BETA" | "DEBUG";\n  }\n}\n`,
  )
  expect(await Bun.file(join(app.root, ".hamur/types/hamur.d.ts")).text()).toContain(
    `/// <reference path="./features.d.ts" />`,
  )
  const read = async (file: string) => JSON.parse(await Bun.file(join(app.root, ".hamur", file)).text()).compilerOptions
  expect((await read("tsconfig.app.json")).customConditions).toEqual(["custom"])
  expect((await read("tsconfig.json")).customConditions).toEqual(["custom"])
  expect((await read("tsconfig.server.json")).customConditions).toEqual(["workers"])
  expect((await read("tsconfig.shared.json")).customConditions).toBeUndefined()
  const bare = await typegenApp({}, "")
  expect(await Bun.file(join(bare.root, ".hamur/types/features.d.ts")).exists()).toBe(false)
  expect(
    JSON.parse(await Bun.file(join(bare.root, ".hamur/tsconfig.app.json")).text()).compilerOptions.customConditions,
  ).toBeUndefined()
})

const WORKER = `declare const self: ServiceWorkerGlobalScope;\nself.addEventListener("fetch", (event) => void event.request);\n`

test("an app with app/sw.ts gets .hamur/tsconfig.sw.json with the WebWorker lib, only the worker and its types, and the app contexts leave the worker out", async () => {
  const hook = `hooks: { "prepare:types": (contexts) => { globalThis.__hamurSwContexts = Object.keys(contexts); } }`
  const app = await typegenApp({ "app/sw.ts": WORKER, "app/sw/cache.ts": "export {};\n" }, hook)
  const read = async (file: string) =>
    (await Bun.file(join(app.root, ".hamur", file)).json()) as {
      compilerOptions: Record<string, unknown>
      include: string[]
      exclude?: string[]
    }
  expect((globalThis as { __hamurSwContexts?: string[] }).__hamurSwContexts).toEqual([
    "app",
    "server",
    "shared",
    "node",
    "sw",
  ])
  const sw = await read("tsconfig.sw.json")
  expect(sw.compilerOptions.lib).toEqual(["ESNext", "WebWorker"])
  expect(sw.compilerOptions.types).toEqual([])
  expect(sw.include).toEqual(["../app/sw.ts", "../app/sw", "./types-sw"])
  for (const file of ["tsconfig.app.json", "tsconfig.json"])
    expect((await read(file)).exclude).toEqual(["./types/layers", "../app/sw.ts", "../app/sw"])
  const declaration = await Bun.file(join(app.root, ".hamur/types-sw/service-worker.d.ts")).text()
  expect(declaration).toContain('declare module "#hamur/service-worker" {')
  for (const name of [
    "buildId: string",
    "baseURL: string",
    "revision: string",
    "immutable: readonly ServiceWorkerFile[]",
    "publicFiles: readonly ServiceWorkerFile[]",
    "prerendered: readonly ServiceWorkerFile[]",
  ])
    expect(declaration).toContain(`export const ${name};`)
  expect(declaration).toContain("export interface ServiceWorkerFile { url: string; revision: string; size: number }")
  expect(await Bun.file(join(app.root, ".hamur/types-sw/env.d.ts")).text()).toContain("readonly worker: boolean;")
})

test("an app without a worker has no sw context, and a worker that is removed takes its files with it", async () => {
  const app = await typegenApp({ "app/sw.ts": WORKER }, "")
  expect(await Bun.file(join(app.root, ".hamur/tsconfig.sw.json")).exists()).toBe(true)
  await rm(join(app.root, "app/sw.ts"))
  await createContext({ rootDir: app.root })
  expect(await Bun.file(join(app.root, ".hamur/tsconfig.sw.json")).exists()).toBe(false)
  expect(await Bun.file(join(app.root, ".hamur/types-sw/service-worker.d.ts")).exists()).toBe(false)
  expect(
    ((await Bun.file(join(app.root, ".hamur/tsconfig.app.json")).json()) as { exclude: string[] }).exclude,
  ).toEqual(["./types/layers"])
})

test("the solution tsconfig.json gets the sw reference once", async () => {
  const solution = `{\n  "extends": "./.hamur/tsconfig.json",\n  "files": [],\n  "include": [],\n  "references": [\n    { "path": "./.hamur/tsconfig.app.json" },\n    { "path": "./.hamur/tsconfig.node.json" }\n  ]\n}\n`
  const app = await typegenApp({ "app/sw.ts": WORKER, "tsconfig.json": solution }, "")
  await createContext({ rootDir: app.root })
  const text = await Bun.file(join(app.root, "tsconfig.json")).text()
  expect(text.split("tsconfig.sw.json").length - 1).toBe(1)
  expect(JSON.parse(text).references).toEqual([
    { path: "./.hamur/tsconfig.app.json" },
    { path: "./.hamur/tsconfig.node.json" },
    { path: "./.hamur/tsconfig.sw.json" },
  ])
  const plain = await typegenApp(
    { "app/sw.ts": WORKER, "tsconfig.json": `{ "extends": "./.hamur/tsconfig.json" }\n` },
    "",
  )
  expect(await Bun.file(join(plain.root, "tsconfig.json")).text()).toBe(`{ "extends": "./.hamur/tsconfig.json" }\n`)
})

const manifestOf = async (app: FakeApp) => Bun.file(join(app.root, ".hamur/routes.json")).text()

test("routes.json names the load file of a page", async () => {
  const page = `export default () => "x";`
  const app = await typegenApp(
    { "app/pages/blog/[slug].ts": page, "app/pages/blog/[slug].load.ts": `export const load = () => 1;` },
    "",
  )
  expect(JSON.parse(await manifestOf(app)).pages[1]).toEqual({
    name: "blog-slug",
    path: "/blog/:slug",
    file: "app/pages/blog/[slug].ts",
    loader: "app/pages/blog/[slug].load.ts",
  })
})

test("routes.json lists pages with reads and layout and the server routes, sorted by path, and is rewritten only when its bytes change", async () => {
  const page = `export default () => "x";`
  const server = [
    `import { defineHandler } from "hamur/server";`,
    `export const item = defineHandler({ route: "/api/items/:id", method: "GET", handler: () => 1 });`,
    `export const create = defineHandler({ route: "/api/items", method: "POST", handler: () => 1 });`,
    `export const getPost = defineHandler({ method: "GET", handler: ({ slug }) => slug });`,
    "",
  ].join("\n")
  const app = await typegenApp(
    {
      "app/pages/blog/[slug].ts": `import { param, read } from "hamur/app";\nimport { getPost } from "#server";\nexport const reads = { post: read(getPost, { slug: param("slug") }) };\n${page}`,
      "app/layouts/default.ts": page,
      "server/items.ts": server,
      "server/index.ts": `export { create, getPost, item } from "./items.ts";\n`,
    },
    "",
  )
  const text = await manifestOf(app)
  const shared = { layout: "default" }
  expect(text).toBe(
    `${JSON.stringify(
      {
        version: 1,
        pages: [
          { name: "index", path: "/", file: "app/pages/index.ts", ...shared },
          {
            name: "blog-slug",
            path: "/blog/:slug",
            file: "app/pages/blog/[slug].ts",
            ...shared,
            reads: [
              {
                level: "blog-slug",
                name: "post",
                file: "app/pages/blog/[slug].ts",
                handler: "items.ts#getPost",
                input: { slug: { "~p": "slug" } },
                start: "click",
              },
            ],
          },
        ],
        server: [
          { path: "/api/items", method: "POST", file: "server/items.ts" },
          { path: "/api/items/:id", method: "GET", file: "server/items.ts" },
        ],
      },
      null,
      2,
    )}\n`,
  )

  const before = (await stat(join(app.root, ".hamur/routes.json"))).mtimeMs
  await Bun.sleep(20)
  await createContext({ rootDir: app.root })
  expect((await stat(join(app.root, ".hamur/routes.json"))).mtimeMs).toBe(before)

  await app.write("app/pages/about.ts", page)
  await createContext({ rootDir: app.root })
  expect(JSON.parse(await manifestOf(app)).pages.map((entry: { path: string }) => entry.path)).toEqual([
    "/",
    "/about",
    "/blog/:slug",
  ])
})

test("routes.json lists a path with several params and files with / separators", async () => {
  const page = `export default () => "x";`
  const app = await typegenApp({ "app/pages/shop/[a]/[b].ts": page, "app/pages/items/[a]-[b].ts": page }, "")
  const manifest = JSON.parse(await manifestOf(app))
  expect(manifest.pages.map((entry: { path: string }) => entry.path)).toEqual(["/", "/items/:a-:b", "/shop/:a/:b"])
  for (const entry of manifest.pages) expect(entry.file).toMatch(/^app\/pages\/[^\\]+$/)
})

const solidAdapter = {
  "node_modules/@hamur/adapter-solid/package.json": JSON.stringify({
    name: "@hamur/adapter-solid",
    version: "1.0.0",
    type: "module",
    exports: { "./adapter": "./adapter.js" },
  }),
  "node_modules/@hamur/adapter-solid/adapter.js": `export default { name: "solid", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "c", serverEntry: "s", islandEntry: "i", peers: [] };`,
  "app/islands/solid/Counter.ts": `export default () => "counter";`,
}
const ISLANDS = `experimental: { islandLibraries: ["solid"] }`

test("the Solid island project takes the JSX types of @solidjs/web, which has the jsx-runtime that solid-js lacks", async () => {
  const app = await typegenApp(solidAdapter, ISLANDS)
  const project = (await Bun.file(join(app.root, ".hamur/tsconfig.islands-solid.json")).json()) as {
    compilerOptions: { jsx: string; jsxImportSource: string }
  }
  expect(project.compilerOptions.jsx).toBe("preserve")
  expect(project.compilerOptions.jsxImportSource).toBe("@solidjs/web")
})

test("the island project includes shared/, where the app project's ambient declarations live", async () => {
  const app = await typegenApp(solidAdapter, ISLANDS)
  const project = (await Bun.file(join(app.root, ".hamur/tsconfig.islands-solid.json")).json()) as {
    include: string[]
  }
  expect(project.include).toContain("../shared")
})

test("isSolutionTsconfig: a root that lists no files of its own", () => {
  expect(isSolutionTsconfig(`{ "files": [], "include": [], "references": [] }`)).toBe(true)
  expect(isSolutionTsconfig(`{\n  "files": [\n  ],\n  "references": []\n}`)).toBe(true)
  expect(isSolutionTsconfig(`{ "include": ["app"], "references": [] }`)).toBe(false)
  expect(isSolutionTsconfig(`{ "files": [], "include": ["app/**/*"], "references": [] }`)).toBe(false)
})

test("typegen asks for the island projects in the references of a solution tsconfig.json only, which the other form cannot reference", async () => {
  const warned = (text: string) => async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      await typegenApp({ ...solidAdapter, "tsconfig.json": text }, ISLANDS)
      return warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("HAMUR_W1358"))
    } finally {
      warn.mockRestore()
    }
  }
  const ref = `"references": [{ "path": "./.hamur/tsconfig.app.json" }]`
  expect(await warned(`{ "files": [], "include": [], ${ref} }`)()).toHaveLength(1)
  expect(await warned(`{ "include": ["app"], ${ref} }`)()).toEqual([])
  const island = `{ "path": "./.hamur/tsconfig.islands-solid.json" }`
  expect(await warned(`{ "files": [], "include": [], "references": [${island}] }`)()).toEqual([])
})

test("an island library's specifiers are mapped to its references only with an imports key for the source folder", async () => {
  const projects = async (imports?: Record<string, string>) => {
    const app = await typegenApp(
      { ...solidAdapter, "package.json": JSON.stringify({ name: "fixture", type: "module", imports }) },
      ISLANDS,
    )
    const { compilerOptions, exclude } = (await Bun.file(join(app.root, ".hamur/tsconfig.app.json")).json()) as {
      compilerOptions: { paths: Record<string, string[]> }
      exclude: string[]
    }
    expect(exclude).toContain("../app/islands/solid")
    return compilerOptions.paths
  }
  expect((await projects({ "#app/*": "./app/*" }))["#app/islands/solid/*"]).toEqual(["./islands/solid/*"])
  expect(Object.keys(await projects()).filter((key) => key.includes("islands/"))).toEqual([])
})

test("each island library with a folder has a project, which typegen deletes when the folder goes", async () => {
  const app = await typegenApp(
    {
      ...solidAdapter,
      "node_modules/@hamur/adapter-html/package.json": JSON.stringify({
        name: "@hamur/adapter-html",
        version: "1.0.0",
        type: "module",
        exports: { "./adapter": "./adapter.js" },
      }),
      "node_modules/@hamur/adapter-html/adapter.js": `export default { name: "html", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "c", serverEntry: "s", islandEntry: "i", peers: [] };`,
    },
    `experimental: { islandLibraries: ["solid", "html"] }`,
  )
  const projects = async () =>
    (await readdir(join(app.root, ".hamur"))).filter((name) => name.startsWith("tsconfig.islands-")).sort()
  expect(await projects()).toEqual(["tsconfig.islands-solid.json"])
  await app.write("app/islands/html/Clock.ts", `export default () => "clock";`)
  await createContext({ rootDir: app.root })
  expect(await projects()).toEqual(["tsconfig.islands-html.json", "tsconfig.islands-solid.json"])
  await rm(join(app.root, "app/islands/solid"), { recursive: true })
  await createContext({ rootDir: app.root })
  expect(await projects()).toEqual(["tsconfig.islands-html.json"])
})

test("an island project maps the folder keys of package.json imports, so a specifier without an extension resolves as Bun resolves it", async () => {
  const app = await typegenApp(
    {
      ...solidAdapter,
      "package.json": JSON.stringify({
        name: "fixture",
        type: "module",
        imports: {
          "#app/*": "./app/*",
          "#examples/*": { default: "./examples/*" },
          "#pure/*": "./pure/*.ts",
          "#exact": "./app/exact.ts",
          "#dep/*": "some-package/*",
        },
      }),
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/package.json": JSON.stringify({ name: "base", type: "module", imports: { "#app/*": "./app/*" } }),
      "layers/base/app/pages/index.ts": `export default () => "layer";`,
    },
    `use: [base()], ${ISLANDS}`,
    BASE,
  )
  const project = (await Bun.file(join(app.root, ".hamur/tsconfig.islands-solid.json")).json()) as {
    compilerOptions: { paths: Record<string, string[]> }
  }
  const { paths } = project.compilerOptions
  expect(paths["#app/*"]).toEqual(["../app/*", "../layers/base/app/*"])
  expect(paths["#examples/*"]).toEqual(["../examples/*"])
  expect(Object.keys(paths).filter((key) => /^#(?:pure|exact|dep)/.test(key))).toEqual([])
})

test("the app project maps the folder keys of package.json imports, so a layer's page reaches its own extensionless imports", async () => {
  const app = await typegenApp(
    {
      "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } }),
      "app/utils/shared.ts": `export const shared: number = 1;`,
      "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      "layers/base/package.json": JSON.stringify({ name: "base", type: "module", imports: { "#base/*": "./app/*" } }),
      "layers/base/app/utils/helper.ts": `export const helper: number = 2;`,
      "layers/base/app/pages/from-layer.ts": `import { helper } from "#base/utils/helper";\nimport { shared } from "#app/utils/shared";\nexport const sum: number = helper + shared;\nexport default () => String(sum);`,
    },
    "use: [base()]",
    BASE,
  )
  for (const file of ["tsconfig.json", "tsconfig.app.json"]) {
    const { compilerOptions } = (await Bun.file(join(app.root, ".hamur", file)).json()) as {
      compilerOptions: { paths: Record<string, string[]> }
    }
    expect(compilerOptions.paths["#app/*"]).toEqual(["../app/*"])
    expect(compilerOptions.paths["#base/*"]).toEqual(["../layers/base/app/*"])
  }
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  expect(await tsc(app, "tsconfig.app.json")).toEqual({ code: 0, errors: [] })
})

test("the server and shared projects map the folder keys of package.json imports, so #shared/<name> without an extension resolves there", async () => {
  const app = await typegenApp(
    {
      "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#shared/*": "./shared/*" } }),
      "shared/format.ts": `export const unit: string = "kg";`,
      "shared/label.ts": `import { unit } from "#shared/format";\nexport const label: string = \`1 \${unit}\`;`,
      "server/total.ts": `import { label } from "#shared/label";\nexport const total: string = label;`,
    },
    "",
  )
  for (const file of ["tsconfig.server.json", "tsconfig.shared.json"]) {
    const { compilerOptions } = (await Bun.file(join(app.root, ".hamur", file)).json()) as {
      compilerOptions: { paths: Record<string, string[]> }
    }
    expect([file, compilerOptions.paths["#shared/*"]]).toEqual([file, ["../shared/*"]])
  }
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
  expect(await tsc(app, "tsconfig.server.json")).toEqual({ code: 0, errors: [] })
  expect(await tsc(app, "tsconfig.shared.json")).toEqual({ code: 0, errors: [] })
})
