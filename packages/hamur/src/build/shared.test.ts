import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { buildClient, clientOutDir } from "./client.ts"
import { createContext } from "./context.ts"
import { serverEntryOptions } from "./modules/server-entry.ts"
import { buildServer } from "./server.ts"
import { basePublicPath, defines } from "./shared.ts"
import { publicPath } from "./asset-name.ts"
import { posix } from "../../../../tests/utils/paths.ts"
import { ADAPTER_CONTRACT } from "../adapter/types.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const LOAD_TIMEOUT = 30_000
const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const config = (protection = "") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { importProtection: ${protection || "{}"} } }));`

async function start(
  files: Record<string, string>,
  protection?: string,
): Promise<{ app: FakeApp; run: (target: "client" | "server") => Promise<string> }> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config(protection))
  apps.push(app)
  const run = async (target: "client" | "server") => {
    return createContext({ rootDir: app.root })
      .then((hamur): Promise<unknown> => (target === "client" ? buildClient(hamur) : buildServer(hamur)))
      .then(
        () => "",
        (error: Error) => error.message,
      )
  }
  return { app, run }
}

async function refused(
  files: Record<string, string>,
  target: "client" | "server" = "client",
  protection?: string,
): Promise<string> {
  const { run } = await start(files, protection)
  const message = await run(target)
  expect(message, "the build should fail").not.toBe("")
  return message
}

async function builds(
  files: Record<string, string>,
  target: "client" | "server" = "client",
  protection?: string,
): Promise<void> {
  const { run } = await start(files, protection)
  expect(await run(target)).toBe("")
}

async function outputText(app: FakeApp, dir: string): Promise<string> {
  const glob = new Bun.Glob("**/*.{js,mjs}")
  const parts: string[] = []
  for await (const file of glob.scan({ cwd: join(app.root, dir) }))
    parts.push(await Bun.file(join(app.root, dir, file)).text())
  return parts.join("\n")
}

test(
  "a .server file: reason, full chain and the importing line",
  async () => {
    const message = await refused({
      "app/pages/index.ts": `import { a } from "../utils/a.ts";\nexport default () => String(a);`,
      "app/utils/a.ts": `import { load } from "./secret.server.ts";\nexport const a = load;`,
      "app/utils/secret.server.ts": `export const load = () => 1;`,
    })
    expect(message).toContain(
      "app/utils/a.ts:1:22: HAMUR_E1371 app/utils/secret.server.ts is server-only (.server file) and cannot be imported from client code: app/pages/index.ts → app/utils/a.ts → app/utils/secret.server.ts",
    )
    expect(message).toContain('import { load } from "./secret.server.ts";')
  },
  LOAD_TIMEOUT,
)

const SUFFIXED = {
  "node_modules/dep/package.json": `{ "name": "dep", "type": "module", "exports": { "./x": { "node": "./dist/x.server.js", "import": "./dist/x.js" } } }`,
  "node_modules/dep/dist/x.server.js": `export const where = "node";`,
  "node_modules/dep/dist/x.js": `export const where = "browser";`,
}

test(
  "a .server file inside a package is judged by the package's exports, not its name",
  async () => {
    const files = { ...SUFFIXED, "app/pages/index.ts": `import { where } from "dep/x";\nexport default () => where;` }
    const { app, run } = await start(files)
    expect(await run("server")).toBe("")
    expect(await run("client")).toBe("")
    expect(await outputText(app, ".output/public")).toContain("browser")
    const direct = {
      ...SUFFIXED,
      "app/pages/index.ts": `import { where } from "dep/dist/x.server.js";\nexport default () => where;`,
    }
    await builds({ ...direct, "node_modules/dep/package.json": `{ "name": "dep", "type": "module" }` }, "server")
    await builds({ ...direct, "node_modules/dep/package.json": `{ "name": "dep", "type": "module" }` }, "client")
    const workspace = await createApp(
      {
        "app/pages/index.ts": `import { token } from "@ws/secrets";\nexport default () => token;`,
        "packages/secrets/package.json": `{ "name": "@ws/secrets", "type": "module", "exports": "./index.server.ts" }`,
        "packages/secrets/index.server.ts": `export const token = "T";`,
      },
      config(),
    )
    apps.push(workspace)
    await mkdir(join(workspace.root, "node_modules/@ws"), { recursive: true })
    await symlink(join(workspace.root, "packages/secrets"), join(workspace.root, "node_modules/@ws/secrets"))
    for (const build of [buildServer, buildClient])
      expect(
        await build(await createContext({ rootDir: workspace.root })).then(
          () => "",
          (error: Error) => error.message,
        ),
      ).toBe("")
  },
  LOAD_TIMEOUT,
)

test(
  "a .server file of the app, and of a layer shipped as a package, keeps the refusal",
  async () => {
    const own = await refused(
      {
        "app/utils/a.server.ts": `export const a = 1;`,
        "app/pages/index.ts": `import { a } from "../utils/a.server.ts";\nexport default () => String(a);`,
      },
      "server",
    )
    expect(own).toContain(
      "app/utils/a.server.ts is server-only (.server file) and cannot be imported from client code: app/pages/index.ts → app/utils/a.server.ts",
    )
    const layered = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "node_modules/base-layer/package.json": `{ "name": "base-layer", "type": "module" }`,
        "node_modules/base-layer/hamur.config.ts": `import { defineConfig } from "hamur";\nexport default defineConfig(() => ({}));`,
        "node_modules/base-layer/app/utils/b.server.ts": `export const b = 1;`,
        "node_modules/base-layer/app/pages/other.ts": `import { b } from "../utils/b.server.ts";\nexport default () => String(b);`,
      },
      `import baseLayer from "base-layer/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [baseLayer()] }));`,
    )
    apps.push(layered)
    for (const build of [buildServer, buildClient]) {
      const message = await build(await createContext({ rootDir: layered.root })).then(
        () => "",
        (error: Error) => error.message,
      )
      expect(message).toContain("b.server.ts is server-only (.server file) and cannot be imported from client code")
    }
  },
  LOAD_TIMEOUT,
)

test(
  "a file under serverDir, imported statically",
  async () => {
    const message = await refused({
      "app/pages/index.ts": `import { a } from "../utils/a.ts";\nexport default () => String(a);`,
      "app/utils/a.ts": `import { db } from "../../server/utils/db.ts";\nexport const a = db;`,
      "server/utils/db.ts": `export const db = 1;`,
    })
    expect(message).toContain(
      "server/utils/db.ts is server-only (server/) and cannot be imported from client code: app/pages/index.ts → app/utils/a.ts → server/utils/db.ts",
    )
  },
  LOAD_TIMEOUT,
)

const TODO_FUNCTIONS = {
  "server/utils/db.ts": `export const db = { add: (title: string) => ["DB_MARK", title] };`,
  "server/index.ts": `export { addTodo, listTodos } from "./todo.ts";`,
  "server/todo.ts": [
    `import { defineHandler } from "hamur/server";`,
    `import { db } from "./utils/db.ts";`,
    `const secret = "MODULE_MARK";`,
    `export const addTodo = defineHandler({ async handler(title: string) { return db.add(title + "HANDLER_MARK" + secret); } });`,
    `export const listTodos = defineHandler({ method: "GET", handler: () => ["LIST_MARK"] });`,
  ].join("\n"),
}

test(
  "a client import of a handler gets the stub: ids and URLs, no handler text and none of its imports; the server bundle keeps them",
  async () => {
    const { app, run } = await start({
      "app/pages/index.ts": `import { addTodo } from "#server";\nexport default () => String(addTodo.id);`,
      "app/pages/list.ts": `import { listTodos } from "#server";\nexport default () => listTodos.url;`,
      ...TODO_FUNCTIONS,
    })
    await linkPackages(app.root)
    expect(await run("client")).toBe("")
    const client = await outputText(app, ".output/public")
    const id = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)
    expect(client).toContain(`/_hamur/fn/${id("addTodo")}`)
    expect(client).toContain(`/_hamur/fn/${id("listTodos")}`)
    for (const mark of ["HANDLER_MARK", "MODULE_MARK", "DB_MARK", "LIST_MARK", "server/utils/db"])
      expect(client, mark).not.toContain(mark)
    expect(await run("server")).toBe("")
    const server = await outputText(app, ".output/server")
    for (const mark of ["HANDLER_MARK", "DB_MARK", "LIST_MARK"]) expect(server, mark).toContain(mark)
  },
  LOAD_TIMEOUT,
)

test(
  "the client stub keeps the middleware and handlerMiddleware with their client parts only; the server bundle keeps the server parts",
  async () => {
    const { app, run } = await start({
      "app/pages/index.ts": `import { addTodo } from "#server";\nexport default () => String(addTodo.id);`,
      "server/utils/db.ts": `export const db = { mark: (text: string) => ["DB_MARK", text] };`,
      "server/index.ts": `import { defineServer } from "hamur/server";\nimport { shared } from "./shared.ts";\nexport { addTodo } from "./todo.ts";\nexport default defineServer({ handlerMiddleware: [shared] });`,
      "server/shared.ts": [
        `import { defineMiddleware } from "hamur/app";`,
        `import { db } from "./utils/db.ts";`,
        `export const shared = defineMiddleware({ server: ({ next }) => next({ context: { shared: db.mark("SHARED_SERVER_MARK") } }), client: ({ next }) => next({ headers: { "x-shared": "SHARED_CLIENT_MARK" } }) });`,
      ].join("\n"),
      "server/auth.ts": [
        `import { defineMiddleware } from "hamur/app";`,
        `import { db } from "./utils/db.ts";`,
        `export const auth = defineMiddleware({`,
        `  async server({ next }) { return next({ context: { user: db.mark("AUTH_SERVER_MARK") } }); },`,
        `  client: ({ next }) => next({ sendContext: { tz: "AUTH_CLIENT_MARK" } }),`,
        `});`,
      ].join("\n"),
      "server/todo.ts": [
        `import { defineMiddleware, defineHandler } from "hamur/server";`,
        `import { db } from "./utils/db.ts";`,
        `import { auth } from "./auth.ts";`,
        `export const addTodo = defineHandler({`,
        `  middleware: [auth, defineMiddleware({ server: ({ next }) => next({ context: { inline: db.mark("INLINE_SERVER_MARK") } }), client: ({ next }) => next({ headers: { "x-inline": "INLINE_CLIENT_MARK" } }) })],`,
        `  handler: (title: string) => db.mark(title + "HANDLER_MARK"),`,
        `});`,
      ].join("\n"),
    })
    await linkPackages(app.root)
    expect(await run("client")).toBe("")
    const client = await outputText(app, ".output/public")
    for (const mark of ["SHARED_CLIENT_MARK", "AUTH_CLIENT_MARK", "INLINE_CLIENT_MARK"])
      expect(client, mark).toContain(mark)
    for (const mark of ["SHARED_SERVER_MARK", "AUTH_SERVER_MARK", "INLINE_SERVER_MARK", "HANDLER_MARK", "DB_MARK"])
      expect(client, mark).not.toContain(mark)
    expect(await run("server")).toBe("")
    const server = await outputText(app, ".output/server")
    for (const mark of ["SHARED_SERVER_MARK", "AUTH_SERVER_MARK", "INLINE_SERVER_MARK", "HANDLER_MARK"])
      expect(server, mark).toContain(mark)
  },
  LOAD_TIMEOUT,
)

const BOOKS = {
  "app/pages/index.ts": `import { getBook } from "#server";\nexport default () => String(getBook.id);`,
  "server/index.ts": `import { defineServer } from "hamur/server";\nimport { limitHandlers } from "./limits.ts";\nexport { getBook } from "./books.ts";\nexport default defineServer({ handlerMiddleware: [limitHandlers] });`,
  "server/books.ts": `import { defineHandler } from "hamur/server";\nexport const getBook = defineHandler({ handler: () => "BOOK_MARK" });`,
}

test(
  "a handlerMiddleware file with only a server part, imported from hamur/server, builds and adds nothing to the client",
  async () => {
    const { app, run } = await start({
      ...BOOKS,
      "server/limits.ts": `import { defineMiddleware, rateLimit } from "hamur/server";\nexport const limitHandlers = defineMiddleware({ server: rateLimit({ limit: 240, window: 60, key: () => "LIMIT_MARK" }) });\n`,
    })
    await linkPackages(app.root)
    expect(await run("client")).toBe("")
    const client = await outputText(app, ".output/public")
    expect(client).not.toContain("LIMIT_MARK")
    expect(client).not.toContain("rateLimit")
    expect(await run("server")).toBe("")
    expect(await outputText(app, ".output/server")).toContain("LIMIT_MARK")
  },
  LOAD_TIMEOUT,
)

test(
  "a listed middleware file from hamur/server keeps its client part",
  async () => {
    const { app, run } = await start({
      ...BOOKS,
      "server/limits.ts": `import { defineMiddleware, rateLimit } from "hamur/server";\nexport const limitHandlers = defineMiddleware({ server: rateLimit({ limit: 240, window: 60, key: () => "LIMIT_MARK" }), client: ({ next }) => next({ headers: { "x-limit": "LIMIT_CLIENT_MARK" } }) });\n`,
    })
    await linkPackages(app.root)
    expect(await run("client")).toBe("")
    const client = await outputText(app, ".output/public")
    expect(client).toContain("LIMIT_CLIENT_MARK")
    expect(client).not.toContain('LIMIT_MARK"')
  },
  LOAD_TIMEOUT,
)

test(
  "a listed middleware file with other code still fails, naming the door that lists it",
  async () => {
    const { app, run } = await start({
      ...BOOKS,
      "server/limits.ts": `import { defineMiddleware, rateLimit } from "hamur/server";\nconst window = 60;\nexport const limitHandlers = defineMiddleware({ server: rateLimit({ limit: 240, window }) });\n`,
    })
    await linkPackages(app.root)
    expect(await run("client")).toContain(
      "server/limits.ts:2: HAMUR_E1378 a function middleware file that client code imports may hold only imports",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "the import chain of a refused middleware file names the door that lists it",
  async () => {
    const message = await refused({
      ...BOOKS,
      "server/limits.ts": `import { defineMiddleware, rateLimit } from "hamur/server";\nexport const limitHandlers = defineMiddleware({ client: ({ next }) => next({ headers: { "x-limit": String(rateLimit) } }) });\n`,
    })
    expect(message).toContain(
      "hamur/server is server-only (hamur/server) and cannot be imported from client code: server/index.ts → server/limits.ts → hamur/server",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "middleware declared in the handler file itself fails the build",
  async () => {
    const { app, run } = await start({
      "app/pages/index.ts": `import { y } from "#server";\nexport default () => String(y);`,
      "server/index.ts": `export { y } from "./todo.ts";`,
      "server/todo.ts": [
        `import { defineMiddleware, defineHandler } from "hamur/server";`,
        `const local = defineMiddleware({ client: ({ next }) => next() });`,
        `export const y = defineHandler({ middleware: [local], handler: () => 1 });`,
      ].join("\n"),
    })
    await linkPackages(app.root)
    expect(await run("client")).toContain(
      `server/todo.ts: HAMUR_E1173 export "y": middleware "local" is declared in a handler file`,
    )
  },
  LOAD_TIMEOUT,
)

const MIDDLEWARE_PAGE = `import { y } from "#server";\nexport default () => String(y);`
const MIDDLEWARE_DOOR = { "server/index.ts": `export { y } from "./todo.ts";` }
const SECRET_UTIL = `export const secret = { async server({ next }: any) { return next({ context: { k: "SECRET_SERVER_MARK" } }); } };`

test(
  "a middleware file or call the client build cannot split fails with the file and line",
  async () => {
    const todo = (middleware = "auth") =>
      [
        `import { defineHandler } from "hamur/server";`,
        `import { auth } from "./auth.ts";`,
        `export const y = defineHandler({ middleware: [${middleware}], handler: () => 1 });`,
      ].join("\n")
    const head = `import { defineMiddleware } from "hamur/app";\nimport { secret } from "./utils/secret.ts";\n`
    for (const [files, where] of [
      [
        {
          "server/auth.ts": `${head}const def = { server: secret.server };\nexport const auth = defineMiddleware(def);`,
        },
        "server/auth.ts:3",
      ],
      [
        {
          "server/auth.ts": `${head}const TOKEN = "AUTH_TOPLEVEL_MARK";\nexport const auth = defineMiddleware({ server: ({ next }) => next({ context: { TOKEN } }) });`,
        },
        "server/auth.ts:3",
      ],
      [
        {
          "server/auth.ts": `${head}\nexport const auth = defineMiddleware(\n  { ...secret, client: ({ next }) => next() });`,
        },
        "server/auth.ts:4",
      ],
      [
        { "server/auth.ts": `${head}export const auth = defineMiddleware({ server: secret.server, other: 1 });` },
        "server/auth.ts:3",
      ],
      [
        {
          "server/auth.ts": `${head}export const auth = defineMiddleware({ client: ({ next }) => next() });\nexport const alias = defineMiddleware;`,
        },
        "server/auth.ts:4",
      ],
      [
        {
          "server/auth.ts": `${head}export const auth = defineMiddleware({ client: ({ next }) => next() });`,
          "server/todo.ts": todo(`auth, defineMiddleware({ ...secret })`).replace(
            `import { auth }`,
            `import { secret } from "./utils/secret.ts";\nimport { defineMiddleware } from "hamur/server";\nimport { auth }`,
          ),
        },
        "server/todo.ts:",
      ],
    ] as const) {
      const { app, run } = await start({
        "app/pages/index.ts": MIDDLEWARE_PAGE,
        "server/utils/secret.ts": SECRET_UTIL,
        ...MIDDLEWARE_DOOR,
        "server/todo.ts": todo(),
        ...files,
      })
      await linkPackages(app.root)
      const message = await run("client")
      expect(message, where).toContain(where)
      expect(message, where).toContain("move server code into server/utils")
    }
  },
  LOAD_TIMEOUT,
)

test(
  "middleware from a package follows the same rule in the client build",
  async () => {
    const pkg = (body: string) => ({
      "node_modules/mw-pkg/package.json": `{ "name": "mw-pkg", "type": "module", "exports": "./index.js" }`,
      "node_modules/mw-pkg/index.js": `import { defineMiddleware } from "hamur/app";\n${body}`,
      ...MIDDLEWARE_DOOR,
      "server/todo.ts": `import { defineHandler } from "hamur/server";\nimport { pkg } from "mw-pkg";\nexport const y = defineHandler({ middleware: [pkg], handler: () => 1 });`,
      "app/pages/index.ts": MIDDLEWARE_PAGE,
    })
    const refusedApp = await start(
      pkg(
        `const KEY = "PKG_TOPLEVEL_MARK";\nexport const pkg = defineMiddleware({ server: ({ next }) => next({ context: { KEY } }) });`,
      ),
    )
    await linkPackages(refusedApp.app.root)
    const message = await refusedApp.run("client")
    expect(posix(message)).toContain("mw-pkg/index.js:2")
    expect(message).toContain("move server code into server/utils")
    const kept = await start(
      pkg(
        `export const pkg = defineMiddleware({\n  server: ({ next }) => next({ context: { k: "PKG_SERVER_MARK" } }),\n  client: ({ next }) => next({ headers: { "x-pkg": "PKG_CLIENT_MARK" } }),\n});`,
      ),
    )
    await linkPackages(kept.app.root)
    expect(await kept.run("client")).toBe("")
    const client = await outputText(kept.app, ".output/public")
    expect(client).toContain("PKG_CLIENT_MARK")
    expect(client).not.toContain("PKG_SERVER_MARK")
  },
  LOAD_TIMEOUT,
)

test(
  "middleware from a workspace-linked package, at its real path outside node_modules, follows the same rule",
  async () => {
    const linked = await mkdtemp(join(tmpdir(), "hamur-linked-"))
    try {
      await writeFile(
        join(linked, "package.json"),
        `{ "name": "mw-linked", "type": "module", "exports": "./src/index.js" }`,
      )
      await mkdir(join(linked, "src"))
      await mkdir(join(linked, "node_modules"))
      await symlink(join(import.meta.dir, "../.."), join(linked, "node_modules/hamur"))
      await writeFile(join(linked, "src/server.js"), `export const secret = () => "LINKED_SERVER_MARK";\n`)
      await writeFile(
        join(linked, "src/index.js"),
        `import { defineMiddleware } from "hamur/app";\nimport { secret } from "./server.js";\nexport const pkg = defineMiddleware({\n  server: ({ next }) => next({ context: { k: secret() } }),\n  client: ({ next }) => next({ headers: { "x-pkg": "LINKED_CLIENT_MARK" } }),\n});\n`,
      )
      const { app, run } = await start({
        ...MIDDLEWARE_DOOR,
        "server/todo.ts": `import { defineHandler } from "hamur/server";\nimport { pkg } from "mw-linked";\nexport const y = defineHandler({ middleware: [pkg], handler: () => 1 });`,
        "app/pages/index.ts": MIDDLEWARE_PAGE,
      })
      await linkPackages(app.root)
      await symlink(linked, join(app.root, "node_modules/mw-linked"))
      expect(await run("client")).toBe("")
      const client = await outputText(app, ".output/public")
      expect(client).toContain("LINKED_CLIENT_MARK")
      expect(client).not.toContain("LINKED_SERVER_MARK")
    } finally {
      await rm(linked, { recursive: true, force: true })
    }
  },
  LOAD_TIMEOUT,
)

test(
  "an export not made by defineHandler fails both builds with the file and the export",
  async () => {
    for (const [source, error] of [
      [`export const y = () => 1;`, `HAMUR_E1147 export "y" is not defined with defineHandler`],
      [
        `import { defineHandler } from "hamur/server";\nexport const y = defineHandler({ handler: () => 1 }) && { not: "fn" };`,
        `HAMUR_E1170 export "y": it is not defined with defineHandler`,
      ],
      [
        `import { defineHandler } from "hamur/server";\nexport const y = defineHandler({ handler: () => 1 }).bind(null);`,
        `HAMUR_E1170 export "y": it is not defined with defineHandler`,
      ],
      [
        `import { defineHandler } from "hamur/server";\nexport const y = defineHandler({ handler: () => 1 })\n  || { handler: () => 2 };`,
        `HAMUR_E1170 export "y": it is not defined with defineHandler`,
      ],
      [
        `import { defineHandler } from "hamur/server";\nconst options = { handler: () => 1 };\nexport const y = defineHandler(options);`,
        `HAMUR_E1170 export "y": defineHandler needs an object literal`,
      ],
      [
        `import { defineHandler } from "hamur/server";\nexport const y = defineHandler({ method: "FETCH", handler: () => 1 });`,
        `HAMUR_E1170 export "y": method must be "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "QUERY" or "*"`,
      ],
    ] as const) {
      const { app, run } = await start({
        "app/pages/index.ts": MIDDLEWARE_PAGE,
        ...MIDDLEWARE_DOOR,
        "server/todo.ts": source,
      })
      await linkPackages(app.root)
      for (const target of ["client", "server"] as const)
        expect(await run(target), `${target}: ${source}`).toContain(`server/todo.ts: ${error}`)
    }
  },
  LOAD_TIMEOUT,
)

test(
  "any .server.<ext> file is refused, not only scripts",
  async () => {
    for (const [name, content] of [
      ["config.server.json", `{"k":"SECRET_MARK"}`],
      ["key.server.txt", "SECRET_MARK"],
      ["Panel.server.vue", "<template>SECRET_MARK</template>"],
      ["Panel.server.svelte", "SECRET_MARK"],
    ] as const) {
      const message = await refused({
        "app/pages/index.ts": `import x from "../utils/${name}";\nexport default () => String(x);`,
        [`app/utils/${name}`]: content,
      })
      expect(message, name).toContain(
        `app/utils/${name} is server-only (.server file) and cannot be imported from client code: app/pages/index.ts → app/utils/${name}`,
      )
    }
  },
  LOAD_TIMEOUT,
)

test(
  "server folders are matched without case",
  async () => {
    const shared = await refused({
      "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#shared/*": "./shared/*" } }),
      "app/pages/index.ts": `import { x } from "#shared/Server/x.ts";\nexport default () => String(x);`,
      "shared/Server/x.ts": `export const x = "SECRET_MARK";`,
    })
    expect(shared).toContain("shared/Server/x.ts is server-only (server folder)")
    const root = await refused({
      "app/pages/index.ts": `import { db } from "../../Server/utils/db.ts";\nexport default () => String(db);`,
      "Server/utils/db.ts": `export const db = "SECRET_MARK";`,
    })
    expect(root).toContain("Server/utils/db.ts is server-only (server/)")
  },
  LOAD_TIMEOUT,
)

test(
  "serverOnly through a namespace import is rewritten and its imports dropped",
  async () => {
    const { app, run } = await start({
      "app/pages/index.ts": `import * as app from "hamur/app";\nimport { s } from "../utils/s.ts";\nexport default () => String(app.serverOnly(() => s()));`,
      "app/utils/s.ts": `export const s = () => "SECRET_MARK";`,
    })
    await linkPackages(app.root)
    expect(await run("client")).toBe("")
    const client = await outputText(app, ".output/public")
    expect(client).not.toContain("SECRET_MARK")
    expect(client).toContain("serverOnly() function called in the browser")
  },
  LOAD_TIMEOUT,
)

test(
  "a module that exports serverOnly of hamur/app again fails the build and says where to import it from",
  async () => {
    for (const wrapper of [
      `export { serverOnly } from "hamur/app";`,
      `export * from "hamur/app";`,
      `import { serverOnly } from "hamur/app";\nexport { serverOnly };`,
    ]) {
      const { app, run } = await start({
        "app/pages/index.ts": `import { serverOnly } from "../utils/sides.ts";\nimport { s } from "../utils/s.ts";\nexport default () => String(serverOnly(() => s()));`,
        "app/utils/sides.ts": wrapper,
        "app/utils/s.ts": `export const s = () => "SECRET_MARK";`,
      })
      await linkPackages(app.root)
      const message = await run("client")
      expect(message, wrapper).toContain(`app/utils/sides.ts exports serverOnly`)
      expect(message, wrapper).toContain(
        " again, so the build cannot rewrite the calls in the modules that import it; import ",
      )
      expect(message, wrapper).toMatch(/ where (it is|they are) called/)
    }
  },
  LOAD_TIMEOUT,
)

test(
  "a dynamic import reaches the same refusal with the whole chain",
  async () => {
    const message = await refused({
      "app/pages/index.ts": `export default async () => String((await import("../utils/a.ts")).a);`,
      "app/utils/a.ts": `export const a = async () => (await import("../../server/utils/db.ts")).db;`,
      "server/utils/db.ts": `export const db = 1;`,
    })
    expect(message).toContain(
      "server/utils/db.ts is server-only (server/) and cannot be imported from client code: app/pages/index.ts → app/utils/a.ts → server/utils/db.ts",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "a folder named server or .server below srcDir or shared/",
  async () => {
    const inApp = await refused({
      "app/pages/index.ts": `import { x } from "../server/x.ts";\nexport default () => String(x);`,
      "app/server/x.ts": `export const x = 1;`,
    })
    expect(inApp).toContain(
      "app/server/x.ts is server-only (server folder) and cannot be imported from client code: app/pages/index.ts → app/server/x.ts",
    )
    const hidden = await refused({
      "app/pages/index.ts": `import { x } from "../lib/.server/x.ts";\nexport default () => String(x);`,
      "app/lib/.server/x.ts": `export const x = 1;`,
    })
    expect(hidden).toContain("app/lib/.server/x.ts is server-only (server folder)")
    const shared = await refused({
      "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#shared/*": "./shared/*" } }),
      "app/pages/index.ts": `import { x } from "#shared/server/x.ts";\nexport default () => String(x);`,
      "shared/server/x.ts": `export const x = 1;`,
    })
    expect(shared).toContain(
      "shared/server/x.ts is server-only (server folder) and cannot be imported from client code: app/pages/index.ts → shared/server/x.ts",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "hamur/server, node:* and bun:* specifiers",
  async () => {
    const server = await refused({
      "app/pages/index.ts": `import { defineEventHandler } from "hamur/server";\nexport default () => String(defineEventHandler);`,
    })
    expect(server).toContain(
      "hamur/server is server-only (hamur/server) and cannot be imported from client code: app/pages/index.ts → hamur/server",
    )
    const sub = await refused({
      "app/pages/index.ts": `import { x } from "hamur/server/telemetry";\nexport default () => String(x);`,
    })
    expect(sub).toContain("hamur/server/telemetry is server-only (hamur/server)")
    const node = await refused({
      "app/pages/index.ts": `import { readFileSync } from "node:fs";\nexport default () => String(readFileSync);`,
    })
    expect(node).toContain(
      "node:fs is server-only (node built-in) and cannot be imported from client code: app/pages/index.ts → node:fs",
    )
    const bun = await refused({
      "app/pages/index.ts": `import { Database } from "bun:sqlite";\nexport default () => String(Database);`,
    })
    expect(bun).toContain(
      "bun:sqlite is server-only (bun built-in) and cannot be imported from client code: app/pages/index.ts → bun:sqlite",
    )
  },
  LOAD_TIMEOUT,
)

const DEP = (body: string) => ({
  "node_modules/dep/package.json": `{ "name": "dep", "type": "module", "exports": { ".": "./dist/index.js" } }`,
  "node_modules/dep/dist/index.js": body,
})

test(
  "a dependency's dynamic import of a node: built-in builds, as a module that throws in the browser",
  async () => {
    const { app, run } = await start({
      ...DEP(`export async function read(file) { return (await import("node:fs/promises")).readFile(file, "utf8"); }`),
      "app/pages/index.ts": `import { read } from "dep";\nexport default () => String(read);`,
    })
    expect(await run("client")).toBe("")
    const client = await outputText(app, ".output/public")
    expect(client).toContain("node:fs/promises is server-only (node built-in) and cannot be loaded in the browser")
    expect(client).not.toMatch(/import\(\s*["']node:fs\/promises["']\s*\)/)
  },
  LOAD_TIMEOUT,
)

test(
  "a static import of a node: built-in in a dependency, and a dynamic one in the app, stay refused",
  async () => {
    const staticDep = await refused({
      ...DEP(`import { readFile } from "node:fs/promises";\nexport const read = (file) => readFile(file, "utf8");`),
      "app/pages/index.ts": `import { read } from "dep";\nexport default () => String(read);`,
    })
    expect(staticDep).toContain(
      "node:fs/promises is server-only (node built-in) and cannot be imported from client code: app/pages/index.ts → dep/dist/index.js → node:fs/promises",
    )
    const dynamicApp = await refused({
      "app/pages/index.ts": `export const read = async (file: string) => (await import("node:fs/promises")).readFile(file, "utf8");\nexport default () => String(read);`,
    })
    expect(dynamicApp).toContain(
      "node:fs/promises is server-only (node built-in) and cannot be imported from client code: app/pages/index.ts → node:fs/promises",
    )
    const dynamicBun = await refused({
      ...DEP(`export async function open() { return (await import("bun:sqlite")).Database; }`),
      "app/pages/index.ts": `import { open } from "dep";\nexport default () => String(open);`,
    })
    expect(dynamicBun).toContain(
      "bun:sqlite is server-only (bun built-in) and cannot be imported from client code: app/pages/index.ts → dep/dist/index.js → bun:sqlite",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "a module importing hamur/server-only or server-only is refused, not what imports it",
  async () => {
    for (const marker of ["hamur/server-only", "server-only"]) {
      const message = await refused({
        "app/pages/index.ts": `import { a } from "../utils/a.ts";\nexport default () => String(a);`,
        "app/utils/a.ts": `import "${marker}";\nexport const a = 1;`,
      })
      expect(message).toContain(
        `app/utils/a.ts:1:8: HAMUR_E1371 app/utils/a.ts is server-only (server-only marker) and cannot be imported from client code: app/pages/index.ts → app/utils/a.ts`,
      )
    }
  },
  LOAD_TIMEOUT,
)

test(
  "build.importProtection.client.deny: a string matches the specifier and its subpaths, a RegExp is tested against it",
  async () => {
    const protection = `{ client: { deny: ["pg", /^@internal\\//] } }`
    const exact = await refused(
      { "app/pages/index.ts": `import pg from "pg";\nexport default () => String(pg);` },
      "client",
      protection,
    )
    expect(exact).toContain(
      "pg is refused by importProtection.client.deny and cannot be imported from client code: app/pages/index.ts → pg",
    )
    const sub = await refused(
      { "app/pages/index.ts": `import pool from "pg/lib/pool";\nexport default () => String(pool);` },
      "client",
      protection,
    )
    expect(sub).toContain("pg/lib/pool is refused by importProtection.client.deny")
    const pattern = await refused(
      { "app/pages/index.ts": `import x from "@internal/secrets";\nexport default () => String(x);` },
      "client",
      protection,
    )
    expect(pattern).toContain("@internal/secrets is refused by importProtection.client.deny")
    await builds({ "app/pages/index.ts": `export default () => "pgx";` }, "client", protection)
  },
  LOAD_TIMEOUT,
)

test(
  "the server build refuses client-only markers and importProtection.server.deny",
  async () => {
    for (const marker of ["hamur/client-only", "client-only"]) {
      const message = await refused(
        {
          "app/pages/index.ts": `import { chart } from "../utils/chart.ts";\nexport default () => String(chart);`,
          "app/utils/chart.ts": `import "${marker}";\nexport const chart = 1;`,
        },
        "server",
      )
      expect(message).toContain(
        "app/utils/chart.ts is client-only (client-only marker) and cannot be imported from server code: app/pages/index.ts → app/utils/chart.ts",
      )
    }
    const denied = await refused(
      { "app/pages/index.ts": `import x from "dom-only/x";\nexport default () => String(x);` },
      "server",
      `{ server: { deny: ["dom-only"] } }`,
    )
    expect(denied).toContain(
      "dom-only/x is refused by importProtection.server.deny and cannot be imported from server code: app/pages/index.ts → dom-only/x",
    )
    const pattern = await refused(
      { "app/pages/index.ts": 'import "#shared/blocked"; export default () => 1' },
      "server",
      `{ server: { deny: [/^#shared\\/blocked$/] } }`,
    )
    expect(pattern).toContain("#shared/blocked is refused by importProtection.server.deny")
  },
  LOAD_TIMEOUT,
)

test(
  "a re-export behind a nested #shared alias cannot expose a .server file to a page",
  async () => {
    const message = await refused(
      {
        "package.json": JSON.stringify({ name: "fixture", imports: { "#shared/*": "./shared/*" } }),
        "shared/key.ts": "export const key = 'public'",
        "app/pages/index.ts":
          'import { key } from "#shared/key"; import { other } from "../nested/reexport"; export default () => key + other',
        "app/nested/package.json": JSON.stringify({ name: "nested", imports: { "#shared/*": "./*.server.ts" } }),
        "app/nested/reexport.ts": 'export { key as other } from "#shared/key"',
        "app/nested/key.server.ts": "export const key = 'private'",
      },
      "server",
    )
    expect(message).toContain("app/nested/key.server.ts is server-only (.server file)")
  },
  LOAD_TIMEOUT,
)

const INTERNAL_MESSAGE =
  "hamur/server/internal is internal to Hamur and cannot be imported outside the hamur and @hamur/* packages"

test(
  "the server build refuses hamur/server/internal in an app file, through a static and a dynamic import",
  async () => {
    const staticImport = await refused(
      {
        "server/index.ts": `import { defineServer } from "hamur/server";\nimport { check } from "./auth.ts";\nexport default defineServer({ plugins: [() => void check] });`,
        "server/auth.ts": `import { timingSafeEqual } from "hamur/server/internal";\nexport const check = (a: string) => timingSafeEqual(a, "b");`,
      },
      "server",
    )
    expect(staticImport).toContain(
      `server/auth.ts:1:33: HAMUR_E1369 ${INTERNAL_MESSAGE}: server/index.ts → server/auth.ts`,
    )
    const dynamicImport = await refused(
      {
        "app/pages/index.ts": `export default async () => String(await (await import("../utils/a.ts")).a());`,
        "app/utils/a.ts": `export const a = async () => (await import("hamur/server/internal/x")).timingSafeEqual;`,
      },
      "server",
    )
    expect(dynamicImport).toContain(
      `hamur/server/internal/x is internal to Hamur and cannot be imported outside the hamur and @hamur/* packages: app/pages/index.ts → app/utils/a.ts`,
    )
  },
  LOAD_TIMEOUT,
)

async function serverMessage(
  files: Record<string, string>,
  config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
): Promise<string> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
  apps.push(app)
  return createContext({ rootDir: app.root })
    .then(buildServer)
    .then(
      () => "",
      (error: Error) => error.message,
    )
}

test(
  "the server build refuses hamur/server/internal imported by a door's server/index.ts, through package.json imports and by a relative path",
  async () => {
    const door = await serverMessage({
      "server/index.ts": `import { timingSafeEqual } from "hamur/server/internal";\nimport { defineServer } from "hamur/server";\nexport default defineServer({ plugins: [() => void timingSafeEqual] });`,
    })
    expect(door).toContain(`server/index.ts:1:33: HAMUR_E1369 ${INTERNAL_MESSAGE}: server/index.ts`)
    const imported = await serverMessage({
      "package.json": JSON.stringify({
        name: "fixture",
        type: "module",
        imports: { "#int": "./node_modules/hamur/src/server/internal.ts" },
      }),
      "app/pages/index.ts": `import { timingSafeEqual } from "#int";\nexport default () => String(timingSafeEqual("a", "a"));`,
    })
    expect(imported).toContain(`${INTERNAL_MESSAGE}: app/pages/index.ts`)
    const relative = await serverMessage({
      "app/pages/index.ts": `import { timingSafeEqual } from "../../node_modules/hamur/src/server/internal.ts";\nexport default () => String(timingSafeEqual("a", "a"));`,
    })
    expect(relative).toContain(`app/pages/index.ts:1:33: HAMUR_E1369 ${INTERNAL_MESSAGE}: app/pages/index.ts`)
  },
  LOAD_TIMEOUT,
)

test(
  "a virtual module importing hamur/server/internal is named at the end of the chain",
  async () => {
    const message = await serverMessage(
      { "app/pages/index.ts": `import same from "#hamur/uses-internal";\nexport default () => String(same);` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", hooks: { "templates:extend": (t) => t.push({ filename: "uses-internal", getContents: () => 'import { timingSafeEqual } from "hamur/server/internal";\\nexport default timingSafeEqual("a", "a");' }) } }));`,
    )
    expect(message).toContain(`${INTERNAL_MESSAGE}: app/pages/index.ts → #hamur/uses-internal`)
  },
  LOAD_TIMEOUT,
)

test(
  "hamur/server/internal builds from a package named @hamur/<x>, also workspace-linked, and fails from one named hamur-extra",
  async () => {
    const pkg = (name: string) => ({
      [`node_modules/${name}/package.json`]: JSON.stringify({ name, type: "module", exports: "./index.js" }),
      [`node_modules/${name}/index.js`]: `import { timingSafeEqual } from "hamur/server/internal";\nexport const same = (a, b) => timingSafeEqual(a, b);\n`,
      "app/pages/index.ts": `import { same } from "${name}";\nexport default () => String(same("a", "a"));`,
    })
    const allowed = await start(pkg("@hamur/fixture-internal"))
    expect(await allowed.run("server")).toBe("")
    const other = await start(pkg("hamur-extra"))
    const message = await other.run("server")
    expect(message).toContain(`${INTERNAL_MESSAGE}: app/pages/index.ts → `)
    expect(message).toContain("hamur-extra/index.js")

    const linked = await mkdtemp(join(tmpdir(), "hamur-linked-"))
    try {
      await writeFile(
        join(linked, "package.json"),
        `{ "name": "@hamur/fixture-linked", "type": "module", "exports": "./src/index.js" }`,
      )
      await mkdir(join(linked, "src"))
      await mkdir(join(linked, "node_modules"))
      await symlink(join(import.meta.dir, "../.."), join(linked, "node_modules/hamur"))
      await writeFile(
        join(linked, "src/index.js"),
        `import { timingSafeEqual } from "hamur/server/internal";\nexport const same = (a, b) => timingSafeEqual(a, b);\n`,
      )
      const { app, run } = await start({
        "app/pages/index.ts": `import { same } from "@hamur/fixture-linked";\nexport default () => String(same("a", "a"));`,
      })
      await symlink(linked, join(app.root, "node_modules/@hamur/fixture-linked"))
      expect(await run("server")).toBe("")
    } finally {
      await rm(linked, { recursive: true, force: true })
    }
  },
  LOAD_TIMEOUT,
)

test(
  "the client build keeps its hamur/server refusal for hamur/server/internal",
  async () => {
    const message = await refused({
      "app/pages/index.ts": `import { timingSafeEqual } from "hamur/server/internal";\nexport default () => String(timingSafeEqual);`,
    })
    expect(message).toContain(
      "hamur/server/internal is server-only (hamur/server) and cannot be imported from client code: app/pages/index.ts → hamur/server/internal",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "each marker is fine on its own side",
  async () => {
    await builds(
      { "app/pages/index.ts": `import "client-only";\nimport "hamur/client-only";\nexport default () => "x";` },
      "client",
    )
    await builds(
      { "app/pages/index.ts": `import "server-only";\nimport "hamur/server-only";\nexport default () => "x";` },
      "server",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "a *.client.<ext> module is an empty module with the same exports on the server",
  async () => {
    const { app, run } = await start({
      "app/pages/index.ts": `import { widget, other } from "../utils/widget.client.ts";\nimport Default from "../utils/widget.client.ts";\nexport default () => [typeof widget, typeof other, typeof Default].join();`,
      "app/utils/widget.client.ts": `import "client-only";\nexport const widget = () => "WIDGET_BODY_MARKER";\nexport function other() {}\nexport default class Thing {}`,
    })
    expect(await run("server")).toBe("")
    const server = await outputText(app, ".output/server")
    expect(server).not.toContain("WIDGET_BODY_MARKER")
    expect(await run("client")).toBe("")
    expect(await outputText(app, ".output/public")).toContain("WIDGET_BODY_MARKER")
  },
  LOAD_TIMEOUT,
)

test(
  "serverOnly(fn) in the client build: the call throws and the imports used only inside are gone",
  async () => {
    const { app, run } = await start({
      "app/pages/index.ts": `import { serverOnly } from "hamur/app";\nimport { db } from "../utils/db.ts";\nimport { helper } from "../utils/helper.ts";\nexport default () => String(serverOnly(() => db.query())) + helper();`,
      "app/utils/db.ts": `export const db = { query: () => "DB_QUERY_MARKER" };`,
      "app/utils/helper.ts": `export const helper = () => "HELPER_MARKER";`,
    })
    await linkPackages(app.root)
    expect(await run("client")).toBe("")
    const client = await outputText(app, ".output/public")
    expect(client).not.toContain("DB_QUERY_MARKER")
    expect(client).not.toContain("db.query")
    expect(client).toContain("serverOnly() function called in the browser")
    expect(client).toContain("HELPER_MARKER")
    expect(await run("server")).toBe("")
    const server = await outputText(app, ".output/server")
    expect(server).toContain("DB_QUERY_MARKER")
    expect(server).not.toContain('serverOnly() function called in the browser"); })')
  },
  LOAD_TIMEOUT,
)

test(
  "serverOnly(() => db.query()) with a db that is itself server-only still builds for the client",
  async () => {
    const { app, run } = await start({
      "app/pages/index.ts": `import { serverOnly } from "hamur/app";\nimport { db } from "../../server/utils/db.ts";\nexport default () => String(serverOnly(() => db.query()));`,
      "server/utils/db.ts": `export const db = { query: () => "DB_QUERY_MARKER" };`,
    })
    await linkPackages(app.root)
    expect(await run("client")).toBe("")
    expect(await outputText(app, ".output/public")).not.toContain("DB_QUERY_MARKER")
  },
  LOAD_TIMEOUT,
)

test(
  "clientOnly(fn) in the server build throws and drops its imports; isomorphic keeps the side's value",
  async () => {
    const { app, run } = await start({
      "app/pages/index.ts": `import { clientOnly, isomorphic } from "hamur/app";\nimport { dom } from "../utils/dom.ts";\nimport { node } from "../utils/node.ts";\nexport default () => String(clientOnly(() => dom())) + isomorphic({ server: () => node(), client: () => dom() })();`,
      "app/utils/dom.ts": `export const dom = () => "DOM_MARKER";`,
      "app/utils/node.ts": `export const node = () => "NODE_MARKER";`,
    })
    await linkPackages(app.root)
    expect(await run("server")).toBe("")
    const server = await outputText(app, ".output/server")
    expect(server).toContain("clientOnly() function called on the server")
    expect(server).toContain("NODE_MARKER")
    expect(server).not.toContain("DOM_MARKER")
    expect(await run("client")).toBe("")
    const client = await outputText(app, ".output/public")
    expect(client).toContain("DOM_MARKER")
    expect(client).not.toContain("NODE_MARKER")
  },
  LOAD_TIMEOUT,
)

test(
  "server.csp.trustedTypes sets import.meta.trustedTypes in the client build only and writes the adapter's policies into the entry's policy",
  async () => {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "home";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { csp: { trustedTypes: { policies: ["dompurify"] } } } }));`,
    )
    apps.push(app)
    await app.write(
      "node_modules/@hamur/adapter-fake/adapter.js",
      `export default { name: "fake", contract: ${ADAPTER_CONTRACT}, extensions: [".ts"], clientEntry: "@hamur/adapter-fake/client", serverEntry: "@hamur/adapter-fake/server", peers: [], trustedTypesPolicies: ["fake-lib"] };`,
    )
    const hamur = await createContext({ rootDir: app.root })
    expect(defines(hamur, "client")["import.meta.trustedTypes"]).toBe("true")
    expect(defines(hamur, "server")["import.meta.trustedTypes"]).toBe("false")
    const server = serverEntryOptions(hamur).options.find((line) => line.startsWith("server: "))!
    expect(server).toContain(
      `"require-trusted-types-for":["'script'"],"trusted-types":["hamur","fake-lib","dompurify"]`,
    )

    const off = await createApp(
      { "app/pages/index.ts": `export default () => "home";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { csp: {} } }));`,
    )
    apps.push(off)
    const plain = await createContext({ rootDir: off.root })
    expect(defines(plain, "client")["import.meta.trustedTypes"]).toBe("false")
    expect(serverEntryOptions(plain).options.find((line) => line.startsWith("server: "))).not.toContain("trusted-types")
  },
  LOAD_TIMEOUT,
)

test(
  "import.meta.sourcemaps is true in the server build when the maps are linked and Node is the target, and nowhere else",
  async () => {
    const sides = async (preset: string, sourcemap: string) => {
      const app = await createApp(
        { "app/pages/index.ts": `export default () => "home";` },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}${sourcemap ? `, build: { sourcemap: ${sourcemap} }` : ""} }));`,
      )
      apps.push(app)
      const hamur = await createContext({ rootDir: app.root })
      return [defines(hamur, "server")["import.meta.sourcemaps"], defines(hamur, "client")["import.meta.sourcemaps"]]
    }
    expect(await sides("node", `{ server: "linked" }`)).toEqual(["true", "false"])
    expect(await sides("node", `{ server: "external" }`)).toEqual(["false", "false"])
    expect(await sides("node", "")).toEqual(["false", "false"])
    expect(await sides("bun", "")).toEqual(["false", "false"])
    expect(await sides("cloudflare", "")).toEqual(["false", "false"])
    expect(await sides("vercel", `{ server: "linked" }`)).toEqual(["true", "false"])
  },
  LOAD_TIMEOUT,
)

test(
  "the client build holds the hamur policy once, across its chunks",
  async () => {
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "app/pages/about.ts": `export default () => "about";`,
        "app/layouts/default.ts": `export default (props: { children: string }) => props.children;`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { csp: { trustedTypes: true } } }));`,
    )
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    await buildClient(hamur)
    const dir = clientOutDir(hamur)
    const chunks = (await readdir(dir)).filter((file) => file.endsWith(".js"))
    expect(chunks.length).toBeGreaterThan(1)
    const policies = (await Promise.all(chunks.map((file) => Bun.file(join(dir, file)).text()))).flatMap((text) => [
      ...text.matchAll(/createPolicy\(\s*"hamur"/g),
    ])
    expect(policies).toHaveLength(1)
  },
  LOAD_TIMEOUT,
)

test("publicPath names the CDN URL in a build and the base in dev; basePublicPath always names the base", () => {
  const at = (dev: boolean) =>
    ({ options: { dev, app: { baseURL: "/docs/", buildAssetsDir: "/_hamur/", cdnURL: "https://cdn.test/" } } }) as never
  expect(publicPath(at(false))).toBe("https://cdn.test/_hamur/")
  expect(publicPath(at(true))).toBe("/docs/_hamur/")
  expect(basePublicPath(at(false))).toBe("/docs/_hamur/")
})
