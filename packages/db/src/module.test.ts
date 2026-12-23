import { Database } from "bun:sqlite"
import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { kitState } from "../../hamur/src/kit/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../tests/utils/app.ts"
import { openDatabases } from "./build/databases.ts"
import module from "./index.ts"
import devtools from "../../devtools/src/index.ts"
import { resolvedOptions } from "./module.ts"
import { diagnostic } from "hamur/kit"
import { posix } from "../../../tests/utils/paths.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const TIMEOUT = 60_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const TODOS = `import { defineHandler } from "hamur/server";
import { useDatabase } from "@hamur/db/server";

export const addTodo = defineHandler({
  route: "/todos",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const db = useDatabase();
    await db.exec("create table if not exists todos (id integer primary key, title text not null)");
    const title = await event.request.text();
    const { lastInsertId } = await db.run\`insert into todos (title) values (\${title})\`;
    return { id: lastInsertId };
  },
});

export const listTodos = defineHandler({
  route: "/todos",
  method: "GET",
  raw: true,
  handler: () => useDatabase().sql\`select id, title from todos order by id\`,
});

export const other = defineHandler({
  route: "/other",
  method: "GET",
  raw: true,
  handler() {
    try {
      useDatabase("analytics");
    } catch (error) {
      return { message: (error as Error).message };
    }
  },
});
`

async function appOf(files: Record<string, string>, db = "{}", preset = "bun"): Promise<FakeApp> {
  const config = `import db from "@hamur/db";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, use: [db(${db})] }));`
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
  apps.push(app)
  await linkPackages(app.root)
  return app
}

const buildError = (app: FakeApp) =>
  createContext({ rootDir: app.root })
    .then(build)
    .then(
      () => "",
      (error: Error) => error.message,
    )

test("the module is named db and declares its hook", () => {
  expect(module.meta).toEqual({ name: "db", hooks: ["db:migrations:dirs"] })
})

test("in hamur dev the database tab follows the built-in devtools tabs and the door adds api/db/*; a build has neither", async () => {
  const app = await appOf({})
  const dev = await createContext({ rootDir: app.root, dev: true, overrides: { use: [devtools(), module()] } })
  const tabs = kitState(dev).devtools.tabs.map(({ name, module: owner }) => [name, owner])
  expect(tabs).toEqual([
    ["overview", "devtools"],
    ["pages", "devtools"],
    ["payload", "devtools"],
    ["config", "devtools"],
    ["server-routes", "devtools"],
    ["storage", "devtools"],
    ["assets", "devtools"],
    ["tasks", "devtools"],
    ["timeline", "devtools"],
    ["plugins", "devtools"],
    ["modules", "devtools"],
    ["inspect", "devtools"],
    ["analyze", "devtools"],
    ["terminals", "devtools"],
    ["audit", "devtools"],
    ["seo", "devtools"],
    ["database", "db"],
  ])
  expect(kitState(dev).devtools.tabs.at(-1)!.view).toEqual({
    type: "module",
    entry: join(import.meta.dir, "devtools.ts"),
  })
  expect(posix(kitState(dev).serverDoors.find((door) => door.name === "db")!.file)).toEndWith(
    "/db/src/server/door-dev.ts",
  )
  await dev.hooks.callHook("close")
  const built = await createContext({ rootDir: app.root, dev: false, overrides: { use: [devtools(), module()] } })
  expect(kitState(built).devtools.tabs).toEqual([])
  expect(posix(kitState(built).serverDoors.find((door) => door.name === "db")!.file)).toEndWith(
    "/db/src/server/door.ts",
  )
  expect(kitState(built).serverDoors.some((door) => door.name === "devtools")).toBe(false)
  await built.hooks.callHook("close")
})

test(
  "on bun the default is .data/db.sqlite; a built server reads and writes it",
  async () => {
    const app = await appOf({
      "server/index.ts": `export { addTodo, listTodos, other } from "./todos.ts";\n`,
      "server/todos.ts": TODOS,
    })
    await build(await createContext({ rootDir: app.root }))
    const served = await serveOutput(app.root, "bun")
    try {
      const post = (title: string) =>
        fetch(`${served.origin}/todos`, { method: "POST", body: title }).then((response) => response.json())
      expect(await post("milk")).toEqual({ id: 1 })
      expect(await post("'); DROP TABLE todos; --")).toEqual({ id: 2 })
      expect(await fetch(`${served.origin}/todos`).then((response) => response.json())).toEqual([
        { id: 1, title: "milk" },
        { id: 2, title: "'); DROP TABLE todos; --" },
      ])
      expect(await fetch(`${served.origin}/other`).then((response) => response.json())).toEqual({
        message: diagnostic(
          { code: "HAMUR_E5529", message: 'No database "analytics": set db.connections.analytics in hamur.config.ts' },
          {},
        ),
      })
    } finally {
      await served.stop()
    }
  },
  TIMEOUT,
)

test(
  "the database queue starts with db as the first plugin and runs the task once",
  async () => {
    const app = await appOf({
      "server/index.ts": 'export { send } from "./send.ts"',
      "server/send.ts": `import { defineHandler, enqueue } from "hamur/server"
export const send = defineHandler({
  route: "/send", method: "POST", raw: true,
  async handler() {
    await enqueue("write", "sent")
    return "queued"
  }
})`,
      "server/tasks/write.ts": `import { defineTask } from "hamur/server"
import { useDatabase } from "@hamur/db/server"
export default defineTask({
  async run(value, ctx) {
    const db = useDatabase()
    await db.exec("create table if not exists messages (body text)")
    await db.run\`insert into messages values (\${value})\`
    ctx.log.info("message written")
  }
})`,
    })
    await build(await createContext({ rootDir: app.root, overrides: { tasks: { queue: { driver: "db" } } } }))
    const served = await serveOutput(app.root, "bun")
    try {
      expect(await fetch(`${served.origin}/send`, { method: "POST" }).then((response) => response.text())).toBe(
        "queued",
      )
      const deadline = performance.now() + 5000
      while (!served.output().includes("message written") && performance.now() < deadline) await Bun.sleep(20)
      expect(served.output()).toContain("message written")
    } finally {
      await served.stop()
    }
    const db = new Database(join(app.root, ".data/db.sqlite"), { readonly: true })
    try {
      expect(db.query("select body from messages").all()).toEqual([{ body: "sent" }])
    } finally {
      db.close()
    }
  },
  TIMEOUT,
)

const ROUTE = {
  "server/index.ts": `export { addTodo, listTodos, other } from "./todos.ts";\n`,
  "server/todos.ts": TODOS,
}

test.skipIf(process.platform === "win32")(
  "a built bun server with its database open exits 0 at drain (skipped on Windows: SIGTERM ends a process with no handler run)",
  async () => {
    const app = await appOf(ROUTE)
    await build(await createContext({ rootDir: app.root }))
    const served = await serveOutput(app.root, "bun")
    try {
      await fetch(`${served.origin}/todos`, { method: "POST", body: "milk" })
      served.kill("SIGTERM")
      expect(await served.exited).toBe(0)
    } finally {
      await served.stop()
    }
  },
  TIMEOUT,
)

/** Two inserts and a select through the built server: the JSON each answer gives. */
async function insertAndSelect(fetcher: (path: string, init?: RequestInit) => Promise<Response>): Promise<unknown[]> {
  const post = (title: string) => fetcher("/todos", { method: "POST", body: title }).then((response) => response.json())
  return [
    await post("milk"),
    await post("'); DROP TABLE todos; --"),
    await fetcher("/todos").then((response) => response.json()),
  ]
}

const WORKER_RUNNER = (fake: string) => `import { fakeD1 } from ${JSON.stringify(fake)};
Bun.plugin({ name: "cloudflare-workers", setup: (build) => build.module("cloudflare:workers", () => ({ exports: { env: globalThis.__env }, loader: "object" })) });
globalThis.__env = { DB: fakeD1() };
const worker = (await import("./.output/server/index.mjs")).default;
const call = (path, init) => worker.fetch(new Request("http://x" + path, init), globalThis.__env, { waitUntil() {}, passThroughOnException() {} });
const post = (title) => call("/todos", { method: "POST", body: title }).then((response) => response.json());
const answers = [await post("milk"), await post("'); DROP TABLE todos; --"), await call("/todos").then((response) => response.json())];
const tables = await globalThis.__env.DB.prepare("select name from sqlite_master where type = 'table' order by name").all();
process.stdout.write(JSON.stringify({ answers, tables: tables.results.map((row) => row.name) }));
`

test(
  "the same insert and select answer the same JSON on bun (bun-sqlite), node (node-sqlite) and cloudflare (d1)",
  async () => {
    const expected = [
      { id: 1 },
      { id: 2 },
      [
        { id: 1, title: "milk" },
        { id: 2, title: "'); DROP TABLE todos; --" },
      ],
    ]
    for (const runtime of ["bun", "node"] as const) {
      const app = await appOf(ROUTE, "{}", runtime)
      await build(await createContext({ rootDir: app.root }))
      const served = await serveOutput(app.root, runtime)
      try {
        expect(await insertAndSelect((path, init) => fetch(`${served.origin}${path}`, init))).toEqual(expected)
        expect(await Bun.file(join(app.root, ".data/db.sqlite")).exists()).toBe(true)
      } finally {
        await served.stop()
      }
    }

    const worker = await appOf(
      {
        ...ROUTE,
        "wrangler.jsonc": `{ "d1_databases": [{ "binding": "DB", "database_name": "app", "database_id": "x" }] }`,
        "server/db/migrations/0001_init.sql": "create table notes (id integer primary key);\n",
      },
      "{}",
      "cloudflare",
    )
    await build(await createContext({ rootDir: worker.root }))
    await worker.write("run.mjs", WORKER_RUNNER(join(import.meta.dir, "connectors/d1-fake.ts")))
    const child = Bun.spawn(["bun", join(worker.root, "run.mjs")], { cwd: worker.root, stdout: "pipe", stderr: "pipe" })
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ])
    expect({ code, err }).toEqual({ code: 0, err: "" })
    expect(JSON.parse(out)).toEqual({ answers: expected, tables: ["todos"] })

    expect(await Bun.file(join(worker.root, ".output/migrations/default/0001_init.sql")).text()).toBe(
      "create table notes (id integer primary key);\n",
    )
    const wrangler = await Bun.file(join(worker.root, ".output/wrangler.json")).json()
    expect(wrangler.d1_databases).toEqual([
      { binding: "DB", database_name: "app", database_id: "x", migrations_dir: "migrations/default" },
    ])
  },
  TIMEOUT * 3,
)

test(
  "a connector the preset cannot run fails the build naming the connection",
  async () => {
    const app = await appOf(
      {},
      `{ connections: { default: { connector: "bun-sqlite", path: "x.sqlite" }, main: { connector: "bun-sql" } } }`,
      "node",
    )
    expect(await buildError(app)).toBe(
      diagnostic(
        {
          code: "HAMUR_E5585",
          message: "{count} database problems:\n{lines}",
        },
        {
          count: 2,
          lines: [
            'Database "default" uses the "bun-sqlite" connector, which the "node" preset cannot run (it runs on: bun, static)',
            'Database "main" uses the "bun-sql" connector, which the "node" preset cannot run (it runs on: bun, static)',
          ].join("\n"),
        },
      ),
    )
    const lite = await appOf(
      {},
      `{ connections: { default: { connector: "node-sqlite", path: "x.sqlite" }, edge: { connector: "d1", binding: "DB" } } }`,
      "bun",
    )
    expect(await buildError(lite)).toBe(
      diagnostic(
        { code: "HAMUR_E5585", message: "{count} database problems:\n{lines}" },
        {
          count: 2,
          lines: [
            'Database "default" uses the "node-sqlite" connector, which the "bun" preset cannot run (it runs on: node)',
            'Database "edge" uses the "d1" connector, which the "bun" preset cannot run (it runs on: cloudflare)',
          ].join("\n"),
        },
      ),
    )
  },
  TIMEOUT,
)

test(
  "every static preset gets bun-sqlite as its default and runs the connectors of static",
  async () => {
    for (const preset of ["cloudflare-pages-static", "vercel-static", "github-pages"]) {
      const app = await appOf({}, "{}", preset)
      const { connections, connectors } = await connectionTemplate(app, false)
      expect([preset, connections, connectors]).toEqual([
        preset,
        { default: { connector: "bun-sqlite", dialect: "sqlite", path: ".data/db.sqlite" } },
        ["bun-sqlite"],
      ])
    }
    const app = await appOf(
      {},
      `{ connections: { default: { connector: "bun-sqlite", path: "x.sqlite" } } }`,
      "cloudflare-pages-static",
    )
    expect(await buildError(app)).toBe("")
  },
  TIMEOUT * 3,
)

test(
  "a d1 connection needs its binding in the app's wrangler config, and wrangler applies its migrations",
  async () => {
    expect(await buildError(await appOf({}, "{}", "cloudflare"))).toBe(
      diagnostic(
        {
          code: "HAMUR_E5581",
          message: `db.connections.default uses the d1 binding "DB", which the app's wrangler config does not declare; add a d1_databases entry with binding "DB"`,
        },
        {},
      ),
    )
    const other = await appOf(
      { "wrangler.json": `{ "d1_databases": [{ "binding": "DB" }] }` },
      `{ connections: { default: { connector: "d1", binding: "MAIN" } } }`,
      "cloudflare",
    )
    expect(await buildError(other)).toBe(
      diagnostic(
        {
          code: "HAMUR_E5581",
          message: `db.connections.default uses the d1 binding "MAIN", which the app's wrangler config does not declare; add a d1_databases entry with binding "MAIN"`,
        },
        {},
      ),
    )
    const migrating = await appOf(
      { "wrangler.json": `{ "d1_databases": [{ "binding": "DB" }] }` },
      `{ migrate: "build" }`,
      "cloudflare",
    )
    expect(await buildError(migrating)).toBe(
      diagnostic(
        {
          code: "HAMUR_E5510",
          message:
            "db.connections.default uses d1, whose migrations wrangler applies; build writes them to .output/migrations/default",
        },
        {},
      ),
    )
    const starting = await appOf(
      { "wrangler.json": `{ "d1_databases": [{ "binding": "DB" }] }` },
      `{ migrate: "start" }`,
      "cloudflare",
    )
    expect(await buildError(starting)).toBe(
      diagnostic(
        {
          code: "HAMUR_E5510",
          message:
            "db.connections.default uses d1, whose migrations wrangler applies; build writes them to .output/migrations/default",
        },
        {},
      ),
    )
  },
  TIMEOUT,
)

test(
  "a wrangler config that does not parse, or a cloudflare.env it does not have, fails naming it",
  async () => {
    expect(await buildError(await appOf({ "wrangler.jsonc": `{ "d1_databases": [ ` }, "{}", "cloudflare"))).toStartWith(
      "HAMUR_E1180 Cannot parse the wrangler config wrangler.jsonc: ",
    )
    expect(await buildError(await appOf({ "wrangler.json": `[]` }, "{}", "cloudflare"))).toBe(
      diagnostic("HAMUR_E1181", "wrangler.json must contain a JSON object"),
    )
    const app = await appOf(
      { "wrangler.json": `{ "d1_databases": [{ "binding": "DB" }], "env": { "staging": {} } }` },
      "{}",
      "cloudflare",
    )
    expect(
      await createContext({ rootDir: app.root, overrides: { cloudflare: { env: "prod" } } })
        .then(build)
        .then(
          () => "",
          (error: Error) => error.message,
        ),
    ).toBe(diagnostic("HAMUR_E1182", 'cloudflare.env "prod" is not an env of the wrangler config (envs: staging)'))
  },
  TIMEOUT,
)

test(
  "the app's own relative migrations_dir is rewritten to resolve from .output/wrangler.json",
  async () => {
    const app = await appOf(
      {
        "wrangler.json": `{ "d1_databases": [{ "binding": "DB", "migrations_dir": "migrations" }] }`,
        "server/db/migrations/0001_init.sql": "create table notes (id integer primary key);\n",
      },
      "{}",
      "cloudflare",
    )
    await build(await createContext({ rootDir: app.root }))
    const wrangler = await Bun.file(join(app.root, ".output/wrangler.json")).json()
    expect(wrangler.d1_databases).toEqual([{ binding: "DB", migrations_dir: "../migrations" }])
    expect(await Bun.file(join(app.root, ".output/migrations/default/0001_init.sql")).exists()).toBe(true)
  },
  TIMEOUT,
)

test(
  "under hamur dev the default is bun-sqlite on every preset, node-sqlite runs as bun-sqlite on the same file, d1 stays d1",
  async () => {
    const connectionsOf = async (app: FakeApp, dev: boolean) => {
      const hamur = await createContext({ rootDir: app.root, dev })
      const text = await hamur.vfs.source("#hamur/db/connections", "server")
      return {
        connections: JSON.parse(/export const connections = (.*);/.exec(text)![1]!),
        connectors: [...text.matchAll(/^ {2}"([a-z0-9-]+)":/gm)].map((match) => match[1]),
      }
    }
    const node = await appOf({}, "{}", "node")
    expect(await connectionsOf(node, false)).toEqual({
      connections: { default: { connector: "node-sqlite", dialect: "sqlite", path: ".data/db.sqlite" } },
      connectors: ["node-sqlite"],
    })
    expect(await connectionsOf(node, true)).toEqual({
      connections: { default: { connector: "bun-sqlite", dialect: "sqlite", path: ".data/db.sqlite" } },
      connectors: ["bun-sqlite"],
    })
    const configured = await appOf(
      {},
      `{ connections: { default: { connector: "node-sqlite", path: ".data/app.sqlite" }, edge: { connector: "d1", binding: "DB" } } }`,
      "node",
    )
    expect(await connectionsOf(configured, true)).toEqual({
      connections: {
        default: { connector: "bun-sqlite", dialect: "sqlite", path: ".data/app.sqlite" },
        edge: { connector: "d1", dialect: "sqlite", binding: "DB" },
      },
      connectors: ["bun-sqlite", "d1"],
    })
    const cloudflare = await appOf({}, "{}", "cloudflare")
    expect((await connectionsOf(cloudflare, false)).connections).toEqual({
      default: { connector: "d1", dialect: "sqlite", binding: "DB" },
    })
    expect((await connectionsOf(cloudflare, true)).connections).toEqual({
      default: { connector: "bun-sqlite", dialect: "sqlite", path: ".data/db.sqlite" },
    })
  },
  TIMEOUT,
)

test(
  "openDatabase gets the connectors the preset runs, and under hamur dev every one, node-sqlite as bun-sqlite",
  async () => {
    const openableOf = async (preset: string, dev: boolean) => {
      const hamur = await createContext({ rootDir: (await appOf({}, "{}", preset)).root, dev })
      const text = await hamur.vfs.source("#hamur/db/connections", "server")
      const line = /^export const openable = (.*);$/m.exec(text)![1]!
      return {
        preset: /preset: "([a-z]+)"/.exec(line)![1],
        connectors: [...line.matchAll(/"([a-z-]+)": \(\) => import\("([^"]+)"\)/g)].map(
          ([, connector, path]) => `${connector} ${path!.split("/").at(-1)!.replace(/\.ts$/, "")}`,
        ),
      }
    }
    expect(await openableOf("bun", false)).toEqual({
      preset: "bun",
      connectors: ["bun-sqlite bun-sqlite", "bun-sql bun-sql"],
    })
    expect(await openableOf("node", false)).toEqual({ preset: "node", connectors: ["node-sqlite node-sqlite"] })
    expect(await openableOf("cloudflare", false)).toEqual({ preset: "cloudflare", connectors: [] })
    expect(await openableOf("node", true)).toEqual({
      preset: "node",
      connectors: ["bun-sqlite bun-sqlite", "node-sqlite bun-sqlite", "bun-sql bun-sql"],
    })
  },
  TIMEOUT,
)

const NODE_CLIENT = `import { mkdirSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { defineDatabaseClient } from "@hamur/db/server";

export default defineDatabaseClient(() => {
  mkdirSync(".data", { recursive: true });
  const db = new DatabaseSync(".data/client.sqlite");
  const query = async (text: string, params: unknown[]) => {
    const statement = db.prepare(text);
    if (statement.columns().length) return { rows: statement.all(...(params as never[])) as Record<string, unknown>[] };
    const { changes, lastInsertRowid } = statement.run(...(params as never[]));
    return { rows: [], changes: Number(changes), lastInsertId: Number(lastInsertRowid) };
  };
  return {
    query,
    reserve: async () => ({ query, release() {} }),
    async end() {
      db.close();
      writeFileSync(".data/ended", "yes");
    },
  };
});
`

test.skipIf(process.platform === "win32")(
  "a client connection runs the app's file on a built node server, and the drain calls its end (skipped on Windows: SIGTERM ends a process with no handler run)",
  async () => {
    const app = await appOf(
      { ...ROUTE, "server/db/client.ts": NODE_CLIENT },
      `{ connections: { default: { connector: "client", dialect: "sqlite", client: "./server/db/client.ts" } } }`,
      "node",
    )
    await build(await createContext({ rootDir: app.root }))
    const served = await serveOutput(app.root, "node")
    try {
      expect(await insertAndSelect((path, init) => fetch(`${served.origin}${path}`, init))).toEqual([
        { id: 1 },
        { id: 2 },
        [
          { id: 1, title: "milk" },
          { id: 2, title: "'); DROP TABLE todos; --" },
        ],
      ])
      served.kill("SIGTERM")
      expect(await served.exited).toBe(0)
      expect(await Bun.file(join(app.root, ".data/ended")).text()).toBe("yes")
      expect(await Bun.file(join(app.root, ".data/db.sqlite")).exists()).toBe(false)
    } finally {
      await served.stop()
    }
  },
  TIMEOUT,
)

test(
  "a client file that does not resolve fails the build naming the connection",
  async () => {
    const app = await appOf(
      {},
      `{ connections: { analytics: { connector: "client", dialect: "postgres", client: "./server/db/x.ts" } } }`,
    )
    expect(await buildError(app)).toBe(
      diagnostic(
        { code: "HAMUR_E5515", message: 'Cannot find database client "./server/db/x.ts" for db.connections.analytics' },
        {},
      ),
    )
  },
  TIMEOUT,
)

test(
  "vercel and netlify need db.connections.default",
  async () => {
    const app = await appOf({}, "{}", "vercel")
    expect(await buildError(app)).toBe(
      diagnostic(
        {
          code: "HAMUR_E5580",
          message: "@hamur/db needs db.connections.default on the vercel preset: its file system does not keep files",
        },
        {},
      ),
    )
  },
  TIMEOUT,
)

test(
  "client code that imports @hamur/db/server fails the build",
  async () => {
    const app = await appOf({
      "app/pages/index.ts": `import { useDatabase } from "@hamur/db/server";\nexport default () => String(useDatabase);\n`,
    })
    expect(await buildError(app)).toContain(
      "app/pages/index.ts:1:29: HAMUR_E1370 @hamur/db/server is refused by importProtection.client.deny and cannot be imported from client code",
    )
  },
  TIMEOUT,
)

const STAMP = `import { defineHandler } from "hamur/server";
import { useDatabase } from "@hamur/db/server";

export const stamp = defineHandler({
  route: "/stamp",
  method: "GET",
  raw: true,
  async handler() {
    const db = useDatabase();
    await db.exec("create table if not exists stamps (id integer primary key)");
    await db.run\`insert into stamps default values\`;
    return { count: (await db.first<{ n: number }>\`select count(*) as n from stamps\`)!.n };
  },
});
`

async function connectionTemplate(app: FakeApp, dev: boolean) {
  const hamur = await createContext({ rootDir: app.root, dev })
  const text = await hamur.vfs.source("#hamur/db/connections", "server")
  const json = (name: string) => JSON.parse(new RegExp(`export const ${name} = (.*);`).exec(text)![1]!)
  return {
    connections: json("connections"),
    connectors: [...text.matchAll(/^ {2}"([a-z0-9-]+)":/gm)].map((match) => match[1]),
    hamur,
  }
}

const WITH_DEV = `{ connections: { default: { connector: "bun-sql", url: "postgres://x", dev: { connector: "bun-sqlite", path: ".data/dev.sqlite" } } } }`

test(
  "a connection's dev replaces it under hamur dev and in the prerender; the build keeps and bundles the connection itself",
  async () => {
    const app = await appOf({}, WITH_DEV)
    const built = await connectionTemplate(app, false)
    expect([built.connections, built.connectors]).toEqual([
      { default: { connector: "bun-sql", dialect: "postgres", url: "postgres://x" } },
      ["bun-sql"],
    ])
    const dev = await connectionTemplate(app, true)
    const replaced = { default: { connector: "bun-sqlite", dialect: "sqlite", path: ".data/dev.sqlite" } }
    expect([dev.connections, dev.connectors]).toEqual([replaced, ["bun-sqlite"]])
    const noDev = await connectionTemplate(await appOf({}, "{}"), false)
    expect(noDev.connections).toEqual({
      default: { connector: "bun-sqlite", dialect: "sqlite", path: ".data/db.sqlite" },
    })
  },
  TIMEOUT,
)

test(
  "under hamur dev the dev connection takes the writes and the url is never opened; a d1 connection runs through its dev",
  async () => {
    const app = await appOf({}, WITH_DEV)
    const { hamur } = await connectionTemplate(app, true)
    const databases = openDatabases(hamur, resolvedOptions.get(hamur)!)
    const cwd = process.cwd()
    process.chdir(app.root)
    try {
      const db = databases.use()
      await db.exec("create table t (id integer primary key)")
      await db.run`insert into t default values`
      expect(await db.first`select count(*) as n from t`).toEqual({ n: 1 })
    } finally {
      await databases.close()
      process.chdir(cwd)
    }
    expect(await Bun.file(join(app.root, ".data/dev.sqlite")).exists()).toBe(true)

    const edge = await appOf(
      {},
      `{ connections: { default: { connector: "d1", binding: "DB", dev: { connector: "node-sqlite", path: ".data/edge.sqlite" } } } }`,
      "cloudflare",
    )
    expect((await connectionTemplate(edge, true)).connections).toEqual({
      default: { connector: "bun-sqlite", dialect: "sqlite", path: ".data/edge.sqlite" },
    })
    expect((await connectionTemplate(edge, false)).connections).toEqual({
      default: { connector: "d1", dialect: "sqlite", binding: "DB" },
    })
  },
  TIMEOUT,
)

test(
  "the prerender writes to dev, never opening the url, on a build that bundles bun-sql",
  async () => {
    const config = `import db from "@hamur/db";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [db(${WITH_DEV})], prerender: { routes: ["/stamp"] } }));`
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "server/index.ts": `export { stamp } from "./stamp.ts";\n`,
        "server/stamp.ts": STAMP,
      },
      config,
    )
    apps.push(app)
    await linkPackages(app.root)
    const cwd = process.cwd()
    process.chdir(app.root)
    try {
      await build(await createContext({ rootDir: app.root }))
    } finally {
      process.chdir(cwd)
    }
    const dev = new Database(join(app.root, ".data/dev.sqlite"), { readonly: true })
    expect(dev.query("select count(*) as n from stamps").get()).toEqual({ n: 1 })
    dev.close()
    expect(await Bun.file(join(app.root, ".data/db.sqlite")).exists()).toBe(false)
  },
  TIMEOUT,
)

const D1_WITH_DEV = `{ connections: { default: { connector: "d1", binding: "DB", dev: { connector: "bun-sqlite", path: ".data/dev.sqlite" } } } }`

async function buildIn(app: FakeApp): Promise<void> {
  const cwd = process.cwd()
  process.chdir(app.root)
  try {
    await build(await createContext({ rootDir: app.root }))
  } finally {
    process.chdir(cwd)
  }
}

test(
  "a cloudflare build with a d1 connection and a bun-sqlite dev succeeds and its server bundle holds neither bun:sqlite nor the dev path",
  async () => {
    const app = await appOf(
      {
        "wrangler.json": `{ "d1_databases": [{ "binding": "DB", "database_name": "app", "database_id": "x" }] }`,
        "server/index.ts": `export { stamp } from "./stamp.ts";\n`,
        "server/stamp.ts": STAMP,
      },
      D1_WITH_DEV,
      "cloudflare",
    )
    await buildIn(app)
    const files = await Array.fromAsync(
      new Bun.Glob("**/*.{mjs,js}").scan({ cwd: join(app.root, ".output/server"), onlyFiles: true }),
    )
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const text = await Bun.file(join(app.root, ".output/server", file)).text()
      expect(text).not.toContain("bun:sqlite")
      expect(text).not.toContain("dev.sqlite")
    }
  },
  TIMEOUT,
)

const COUNT = `import { defineHandler } from "hamur/server";
import { useDatabase } from "@hamur/db/server";

export const count = defineHandler({
  route: "/count",
  method: "GET",
  raw: true,
  handler: async () => ({ notes: (await useDatabase().first<{ n: number }>\`select count(*) as n from notes\`)!.n }),
});
`

test(
  "the prerender reads a dev database the build migrated first, whatever db.migrate says",
  async () => {
    const db = `{ migrate: false, connections: { default: { connector: "bun-sqlite", path: ".data/prod.sqlite", dev: { connector: "bun-sqlite", path: ".data/dev.sqlite" } } } }`
    const config = `import db from "@hamur/db";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [db(${db})], prerender: { routes: ["/count"] } }));`
    const app = await createApp(
      {
        "app/pages/index.ts": `export default () => "home";`,
        "server/index.ts": `export { count } from "./count.ts";\n`,
        "server/count.ts": COUNT,
        "server/db/migrations/0001_init.sql": "create table notes (id integer primary key);\n",
      },
      config,
    )
    apps.push(app)
    await linkPackages(app.root)
    await buildIn(app)
    expect(await Bun.file(join(app.root, ".output/public/count")).json()).toEqual({ notes: 0 })
    expect(await Bun.file(join(app.root, ".data/prod.sqlite")).exists()).toBe(false)
  },
  TIMEOUT,
)

const ENV_CLIENT = `import { Database } from "bun:sqlite";
import { defineDatabaseClient } from "@hamur/db/server";
import { CLIENT_DB } from "#hamur/env/private";

export default defineDatabaseClient(() => {
  const db = new Database(CLIENT_DB, { create: true, strict: true });
  const query = async (text: string, params: unknown[]) => {
    const statement = db.query(text);
    if (statement.columnNames.length) return { rows: statement.all(...(params as never[])) as Record<string, unknown>[] };
    const { changes, lastInsertRowid } = statement.run(...(params as never[]));
    return { rows: [], changes, lastInsertId: Number(lastInsertRowid) };
  };
  return { query, reserve: async () => ({ query, release() {} }), end: async () => db.close() };
});
`

const CLIENT_FILES = {
  "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ CLIENT_DB: {} });\n`,
  "server/db/client.ts": ENV_CLIENT,
  "server/db/migrations/0001_init.sql":
    "create table notes (id integer primary key);\ninsert into notes default values;\n",
}

const CLIENT = `{ connector: "client", dialect: "sqlite", client: "./server/db/client.ts" }`

/** The rows of `notes` in the client's database file, or `undefined` when nothing created the table. */
function notesIn(file: string): number | undefined {
  const db = new Database(file, { create: true })
  try {
    return db.query<{ n: number }, []>("select count(*) as n from notes").get()?.n
  } catch {
    return undefined
  } finally {
    db.close()
  }
}

test(
  "a client file importing @hamur/db/server and #hamur/env/private runs in the build's own process: hamur db, migrate build, a dev client in the prerender",
  async () => {
    const previous = process.env.CLIENT_DB
    try {
      const cli = await appOf(CLIENT_FILES, `{ migrate: false, connections: { default: ${CLIENT} } }`)
      process.env.CLIENT_DB = join(cli.root, "cli.sqlite")
      const lines: string[] = []
      const { runDbCommand } = await import("./cli.ts")
      expect(
        await runDbCommand(
          { command: "migrate", out: (line) => lines.push(line) },
          await createContext({ rootDir: cli.root, dev: true }),
        ),
      ).toBe(0)
      expect(lines.at(-1)).toBe('1 migration applied to "default"')
      expect(notesIn(process.env.CLIENT_DB)).toBe(1)

      const atBuild = await appOf(CLIENT_FILES, `{ migrate: "build", connections: { default: ${CLIENT} } }`)
      process.env.CLIENT_DB = join(atBuild.root, "build.sqlite")
      await buildIn(atBuild)
      expect(notesIn(process.env.CLIENT_DB)).toBe(1)

      const config = `import db from "@hamur/db";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", use: [db({ migrate: false, connections: { default: { connector: "bun-sqlite", path: ".data/prod.sqlite", dev: ${CLIENT} } } })], prerender: { routes: ["/count"] } }));`
      const dev = await createApp(
        {
          "app/pages/index.ts": `export default () => "home";`,
          "server/index.ts": `export { count } from "./count.ts";\n`,
          "server/count.ts": COUNT,
          ...CLIENT_FILES,
        },
        config,
      )
      apps.push(dev)
      await linkPackages(dev.root)
      process.env.CLIENT_DB = join(dev.root, "dev.sqlite")
      await buildIn(dev)
      expect(await Bun.file(join(dev.root, ".output/public/count")).json()).toEqual({ notes: 1 })
      expect(await Bun.file(join(dev.root, ".data/prod.sqlite")).exists()).toBe(false)
    } finally {
      if (previous === undefined) delete process.env.CLIENT_DB
      else process.env.CLIENT_DB = previous
    }
  },
  TIMEOUT,
)

test(
  "a known id writes the d1_databases entry with migrations_dir; the app's own entry wins; cloudflare.bindings wins over the environment",
  async () => {
    const migration = { "server/db/migrations/0001_init.sql": "create table notes (id integer primary key);\n" }
    const wranglerOf = async (app: FakeApp) =>
      (await Bun.file(join(app.root, ".output/wrangler.json")).json()).d1_databases
    try {
      process.env.HAMUR_CF_DB_ID = "abc"
      const env = await appOf({}, "{}", "cloudflare")
      await build(await createContext({ rootDir: env.root }))
      expect(await wranglerOf(env)).toEqual([{ binding: "DB", database_id: "abc" }])

      process.env.HAMUR_CF_MAIN_ID = "from-env"
      const withMigrations = await appOf(
        migration,
        `{ connections: { default: { connector: "d1", binding: "MAIN" } } }`,
        "cloudflare",
      )
      await build(
        await createContext({
          rootDir: withMigrations.root,
          overrides: { cloudflare: { bindings: { MAIN: { id: "from-config" } } } },
        }),
      )
      expect(await wranglerOf(withMigrations)).toEqual([
        { binding: "MAIN", database_id: "from-config", migrations_dir: "migrations/default" },
      ])
      expect(await Bun.file(join(withMigrations.root, ".output/migrations/default/0001_init.sql")).exists()).toBe(true)

      const own = await appOf(
        { "wrangler.json": `{ "d1_databases": [{ "binding": "DB", "database_id": "mine", "database_name": "app" }] }` },
        "{}",
        "cloudflare",
      )
      await build(await createContext({ rootDir: own.root }))
      expect(await wranglerOf(own)).toEqual([{ binding: "DB", database_id: "mine", database_name: "app" }])
    } finally {
      delete process.env.HAMUR_CF_DB_ID
      delete process.env.HAMUR_CF_MAIN_ID
    }
  },
  TIMEOUT,
)

test(
  "a known id does not write a binding whose name the app's config already uses for another kind",
  async () => {
    try {
      process.env.HAMUR_CF_DB_ID = "abc"
      const vars = await appOf({ "wrangler.json": `{ "vars": { "DB": "x" } }` }, "{}", "cloudflare")
      expect(await buildError(vars)).toBe(
        diagnostic(
          {
            code: "HAMUR_E5509",
            message: `db.connections.default.binding "DB" is already the vars binding of the app's wrangler config; set db.connections.default.binding to another name`,
          },
          {},
        ),
      )
      const kv = await appOf(
        { "wrangler.json": `{ "kv_namespaces": [{ "binding": "DB", "id": "k" }] }` },
        "{}",
        "cloudflare",
      )
      expect(await buildError(kv)).toBe(
        diagnostic(
          {
            code: "HAMUR_E5509",
            message: `db.connections.default.binding "DB" is already the kv_namespaces binding of the app's wrangler config; set db.connections.default.binding to another name`,
          },
          {},
        ),
      )
    } finally {
      delete process.env.HAMUR_CF_DB_ID
    }
  },
  TIMEOUT,
)

test(
  "the environment variable of a binding is its upper-cased name with each other character turned into _",
  async () => {
    try {
      process.env.HAMUR_CF_MY_DB_ID = "dashed"
      const app = await appOf({}, `{ connections: { default: { connector: "d1", binding: "my_db" } } }`, "cloudflare")
      await build(await createContext({ rootDir: app.root }))
      expect((await Bun.file(join(app.root, ".output/wrangler.json")).json()).d1_databases).toEqual([
        { binding: "my_db", database_id: "dashed" },
      ])
    } finally {
      delete process.env.HAMUR_CF_MY_DB_ID
    }
  },
  TIMEOUT,
)

test(
  "an empty id does not count: the d1 binding error stands",
  async () => {
    try {
      process.env.HAMUR_CF_DB_ID = ""
      expect(await buildError(await appOf({}, "{}", "cloudflare"))).toBe(
        diagnostic(
          {
            code: "HAMUR_E5581",
            message: `db.connections.default uses the d1 binding "DB", which the app's wrangler config does not declare; add a d1_databases entry with binding "DB"`,
          },
          {},
        ),
      )
    } finally {
      delete process.env.HAMUR_CF_DB_ID
    }
  },
  TIMEOUT,
)

test(
  "a built server lists through authorizedWhere and tableEntities on the app's own connection",
  async () => {
    const app = await appOf({
      "server/policies/schema.cedarschema": `entity User;
entity Todo { owner: User, title: String, done: Bool };
action view appliesTo { principal: [User], resource: [Todo] };
`,
      "server/policies/todos.cedar": `permit (principal, action, resource) when { resource.owner == principal };
forbid (principal, action, resource) when { resource.done };
`,
      "server/policies/entities.ts": `import { defineEntities } from "hamur/server";
import { tableEntities } from "@hamur/db/server";

export default defineEntities({
  principal: (event) => ({ type: "User", id: event.url.searchParams.get("user") }),
  sources: {
    Todo: tableEntities({
      table: "todos",
      attributes: { owner: "owner_id", title: "title", done: { column: "done", boolean: true } },
    }),
  },
});
`,
      "server/index.ts": `export { todos } from "./todos.ts";\n`,
      "server/todos.ts": `import { authorizedWhere, defineHandler } from "hamur/server";
import { useDatabase } from "@hamur/db/server";

export const todos = defineHandler({
  route: "/todos",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const db = useDatabase();
    await db.exec("create table if not exists todos (id integer primary key, owner_id text, title text, done integer)");
    await db.run\`insert into todos values (1, 'ada', 'a', 0), (2, 'Ada', 'b', 0), (3, 'ada', 'c', 1) on conflict do nothing\`;
    const where = await authorizedWhere(event, "view", "Todo", { alias: "t" });
    return db.sql\`select t.id from todos t where \${where}\`;
  },
});
`,
    })
    await build(await createContext({ rootDir: app.root }))
    const served = await serveOutput(app.root, "bun")
    try {
      const list = (user: string) => fetch(`${served.origin}/todos?user=${user}`).then((response) => response.json())
      expect(await list("ada")).toEqual([{ id: 1 }])
      expect(await list("Ada")).toEqual([{ id: 2 }])
      expect(await list("eve")).toEqual([])
    } finally {
      await served.stop()
    }
  },
  TIMEOUT,
)
