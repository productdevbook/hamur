import { afterEach, expect, spyOn, test } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { Database as SQLite } from "bun:sqlite"
import { build } from "../../../hamur/src/build/build.ts"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createApp, freePort, linkPackages, serveOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { resolvedOptions } from "../module.ts"
import { loadMigrations } from "./migrations.ts"
import { diagnostic } from "hamur/kit"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../hamur/src/config/use.ts"))

const TIMEOUT = 60_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const INIT = "create table todos (id integer primary key, title text not null);\n"
const ADD = "insert into todos (title) values ('first');\n"

const ROWS = `import { defineHandler } from "hamur/server";
import { useDatabase } from "@hamur/db/server";

export const rows = defineHandler({
  route: "/rows",
  method: "GET",
  raw: true,
  handler: () => useDatabase().sql\`select id, name from _hamur_migrations order by id\`,
});
`

const LAYER = `import { defineConfig } from "hamur";\nexport default defineConfig(() => ({}));\n`

async function appOf(files: Record<string, string>, config: string, db = ""): Promise<FakeApp> {
  const layered = "layers/base/hamur.config.ts" in files
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, ...files },
    `import db from "@hamur/db";
${layered ? 'import base from "./layers/base/hamur.config.ts";\n' : ""}import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [${layered ? "base(), " : ""}db(${db})], ...${config} }));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  return app
}

const migrationsOf = async (app: FakeApp) => {
  const hamur = await createContext({ rootDir: app.root })
  return loadMigrations(hamur, resolvedOptions.get(hamur)!)
}

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => "",
    (error: Error) => error.message,
  )

test(
  "the app's, a layer's and a module's directories join per connection, in number order; other files are ignored",
  async () => {
    const app = await appOf(
      {
        "server/db/migrations/0002_add.sql": ADD,
        "server/db/migrations/README.md": "notes",
        "server/db/migrations/cache/0001_cache.sql": "create table c (k text);",
        "layers/base/hamur.config.ts": LAYER,
        "layers/base/server/db/migrations/0001_init.sql": INIT,
        "extra/0010_module.sql": "﻿-- module\r\n",
      },
      `{ preset: "bun", hooks: { "db:migrations:dirs": (dirs) => void dirs.push({ connection: "default", dir: Bun.fileURLToPath(new URL("./extra", import.meta.url)) }) } }`,
      `{ connections: { default: { connector: "bun-sqlite", path: ".data/db.sqlite" }, cache: { connector: "bun-sqlite", path: ".data/cache.sqlite" } } }`,
    )
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    let all: Awaited<ReturnType<typeof migrationsOf>>
    try {
      all = await migrationsOf(app)
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
    expect(
      Object.fromEntries(Object.entries(all).map(([name, list]) => [name, list.map((migration) => migration.file)])),
    ).toEqual({
      default: ["0001_init.sql", "0002_add.sql", "0010_module.sql"],
      cache: ["0001_cache.sql"],
    })
    expect(all.default![2]!.sql).toBe("-- module\r\n")
    expect(all.default![2]!.checksum).toBe(new Bun.CryptoHasher("sha256").update("-- module\n").digest("hex"))
  },
  TIMEOUT,
)

test(
  "a module's directory under a namespace keeps its numbers apart from the app's, applies first, and still refuses a shared number of its own",
  async () => {
    const hook = (namespace: string) =>
      `{ preset: "bun", hooks: { "db:migrations:dirs": (dirs) => void dirs.push({ connection: "default", dir: Bun.fileURLToPath(new URL("./extra", import.meta.url)), namespace: "${namespace}" }) } }`
    const db = `{ connections: { default: { connector: "bun-sqlite", path: ".data/db.sqlite" } } }`
    const all = await migrationsOf(
      await appOf(
        {
          "server/db/migrations/0001_init.sql": INIT,
          "extra/0001_tenants.sql": "create table t (id integer);",
          "extra/0002_more.sql": "-- more\n",
        },
        hook("mod"),
        db,
      ),
    )
    expect(all.default!.map((migration) => [migration.namespace, migration.file])).toEqual([
      ["mod", "0001_tenants.sql"],
      ["mod", "0002_more.sql"],
      [undefined, "0001_init.sql"],
    ])
    expect(
      await failure(
        migrationsOf(await appOf({ "extra/0001_a.sql": "-- a\n", "extra/0001_b.sql": "-- b\n" }, hook("mod"), db)),
      ),
    ).toBe(
      diagnostic({ code: "HAMUR_E5508", message: "Migrations 0001_a.sql and 0001_b.sql share the number 0001" }, {}),
    )
  },
  TIMEOUT,
)

test(
  "a bad name, a shared number and one file in two directories fail naming the files",
  async () => {
    const config = `{ preset: "bun" }`
    const layer = { "layers/base/hamur.config.ts": LAYER }
    expect(await failure(migrationsOf(await appOf({ ...layer, "server/db/migrations/init.sql": INIT }, config)))).toBe(
      diagnostic(
        {
          code: "HAMUR_E5506",
          message: "server/db/migrations/init.sql: a migration is named <number>_<name>.sql (0001_init.sql)",
        },
        {},
      ),
    )
    expect(
      await failure(
        migrationsOf(
          await appOf(
            { ...layer, "server/db/migrations/0002_add_tags.sql": ADD, "server/db/migrations/0002_add_index.sql": ADD },
            config,
          ),
        ),
      ),
    ).toBe(
      diagnostic(
        { code: "HAMUR_E5508", message: "Migrations 0002_add_index.sql and 0002_add_tags.sql share the number 0002" },
        {},
      ),
    )
    expect(
      await failure(
        migrationsOf(
          await appOf(
            {
              ...layer,
              "server/db/migrations/0001_init.sql": INIT,
              "layers/base/server/db/migrations/0001_init.sql": INIT,
            },
            config,
          ),
        ),
      ),
    ).toBe(
      diagnostic(
        {
          code: "HAMUR_E5507",
          message: "Migration 0001_init.sql is in both server/db/migrations and layers/base/server/db/migrations",
        },
        {},
      ),
    )
  },
  TIMEOUT,
)

test(
  'db.migrate "start" applies on the first start of a built bun server, not again on the second, and never while the build prerenders',
  async () => {
    const app = await appOf(
      {
        "server/index.ts": `export { rows } from "./rows.ts";\n`,
        "server/rows.ts": ROWS,
        "server/db/migrations/0001_init.sql": INIT,
        "server/db/migrations/0002_add.sql": ADD,
      },
      `{ preset: "bun", prerender: { routes: ["/"] } }`,
      `{ migrate: "start" }`,
    )
    await build(await createContext({ rootDir: app.root }))
    expect(existsSync(join(app.root, ".data/db.sqlite"))).toBe(false)
    const rows = [
      { id: "0001", name: "init" },
      { id: "0002", name: "add" },
    ]
    for (const run of [1, 2]) {
      const served = await serveOutput(app.root, "bun")
      try {
        expect(await fetch(`${served.origin}/rows`).then((response) => response.json())).toEqual(rows)
        const lines = served
          .output()
          .split("\n")
          .filter((line) => line.includes("Applied"))
        expect(lines.length).toBe(run === 1 ? 2 : 0)
      } finally {
        await served.stop()
      }
    }
  },
  TIMEOUT,
)

test(
  "the module adds the task db:migrate; with migrate false a built bun server applies the files when runTask calls it",
  async () => {
    const MIGRATE = `import { defineHandler, runTask } from "hamur/server";
export const migrateNow = defineHandler({ route: "/migrate", method: "POST", raw: true, handler: () => runTask("db:migrate") });
`
    const app = await appOf(
      {
        "server/index.ts": `export { rows } from "./rows.ts";\nexport { migrateNow } from "./migrate.ts";\n`,
        "server/rows.ts": ROWS,
        "server/migrate.ts": MIGRATE,
        "server/db/migrations/0001_init.sql": INIT,
      },
      `{ preset: "bun" }`,
      `{ migrate: false }`,
    )
    const hamur = await createContext({ rootDir: app.root })
    expect(hamur.tasks.find((task) => task.name === "db:migrate")).toMatchObject({
      module: "db",
      description: "Apply the pending SQL migrations of every connection, or of one",
    })
    await build(hamur)
    const served = await serveOutput(app.root, "bun")
    try {
      expect(existsSync(join(app.root, ".data/db.sqlite"))).toBe(false)
      const migrateNow = () => fetch(`${served.origin}/migrate`, { method: "POST" }).then((response) => response.json())
      expect(await migrateNow()).toEqual({ default: ["0001_init.sql"] })
      expect(await migrateNow()).toEqual({ default: [] })
      expect(await fetch(`${served.origin}/rows`).then((response) => response.json())).toEqual([
        { id: "0001", name: "init" },
      ])
    } finally {
      await served.stop()
    }
  },
  TIMEOUT,
)

test(
  'db.migrate "start": a failing file stops the start with exit 1 and its message',
  async () => {
    const app = await appOf(
      { "server/db/migrations/0001_init.sql": INIT, "server/db/migrations/0002_add.sql": "this is not sql;" },
      `{ preset: "bun" }`,
      `{ migrate: "start" }`,
    )
    await build(await createContext({ rootDir: app.root }))
    const message = await failure(serveOutput(app.root, "bun"))
    expect(message).toContain("exited with 1")
    expect(message).toContain('Migration 0002_add.sql failed: near "this": syntax error')
    const db = new SQLite(join(app.root, ".data/db.sqlite"), { readonly: true })
    expect(db.query("select id from _hamur_migrations").all()).toEqual([{ id: "0001" }])
    db.close()
  },
  TIMEOUT,
)

test(
  'db.migrate "build" applies during hamur build; "start" on a preset without a server start fails the build',
  async () => {
    const app = await appOf({ "server/db/migrations/0001_init.sql": INIT }, "{}")
    await app.write(
      "hamur.config.ts",
      `import db from "@hamur/db";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [db({ migrate: "build", connections: { default: { connector: "bun-sqlite", path: ${JSON.stringify(join(app.root, ".data/built.sqlite"))} } } })], preset: "bun" }));`,
    )
    await build(await createContext({ rootDir: app.root }))
    const db = new SQLite(join(app.root, ".data/built.sqlite"), { readonly: true })
    expect(db.query("select id from _hamur_migrations").all()).toEqual([{ id: "0001" }])
    db.close()

    const other = await appOf({}, `{ preset: "static" }`, `{ migrate: "start" }`)
    expect(await failure(createContext({ rootDir: other.root }).then(build))).toBe(
      diagnostic(
        {
          code: "HAMUR_E5511",
          message:
            'db.migrate "start" needs a server start, which the "static" preset has not; use "build" or run hamur db migrate --prod in the deploy step',
        },
        {},
      ),
    )
  },
  TIMEOUT,
)

test(
  "hamur dev applies the migrations at start and a file added while it runs; a changed applied file is reported",
  async () => {
    const app = await appOf(
      {
        "server/index.ts": `export { rows } from "./rows.ts";\n`,
        "server/rows.ts": ROWS,
        "server/db/migrations/0001_init.sql": INIT,
      },
      `{ preset: "bun" }`,
    )
    const port = freePort()
    const child = Bun.spawn(
      [process.execPath, join(import.meta.dir, "../../../hamur/bin/hamur.ts"), "dev", app.root, "--port", String(port)],
      {
        cwd: app.root,
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, NO_COLOR: "1" },
      },
    )
    let output = ""

    for (const stream of [child.stdout, child.stderr]) {
      void (async () => {
        for await (const chunk of stream) output += new TextDecoder().decode(chunk)
      })()
    }
    const until = async <T>(read: () => Promise<T | undefined> | T | undefined, what: string): Promise<T> => {
      const deadline = performance.now() + 30_000
      while (performance.now() < deadline) {
        const value = await read()
        if (value !== undefined) return value
        await Bun.sleep(100)
      }
      throw new Error(`hamur dev never ${what}:\n${output}`)
    }
    const applied = () => {
      const db = new SQLite(join(app.root, ".data/db.sqlite"), { readonly: true })
      try {
        return (db.query("select id from _hamur_migrations order by id").all() as { id: string }[]).map((row) => row.id)
      } finally {
        db.close()
      }
    }
    try {
      const rows = await until(
        () =>
          fetch(`http://localhost:${port}/rows`).then(
            (response) => (response.ok ? response.json() : undefined),
            () => undefined,
          ),
        "answered /rows",
      )
      expect(rows).toEqual([{ id: "0001", name: "init" }])
      await app.write("server/db/migrations/0002_add.sql", ADD)
      await until(() => (applied().includes("0002") ? true : undefined), "applied 0002_add.sql")
      expect(applied()).toEqual(["0001", "0002"])
      await app.write("server/db/migrations/0001_init.sql", `${INIT}-- edited\n`)
      await until(
        () => (output.includes("Migration 0001_init.sql changed after it was applied") ? true : undefined),
        "reported the changed file",
      )
    } finally {
      child.kill()
      await child.exited
    }
  },
  TIMEOUT,
)
