import { afterEach, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { createApp, linkPackages, type FakeApp } from "../../../tests/utils/app.ts"
import { loadRows } from "../../hamur/src/cli/diagnostic.ts"
import { failureText } from "../../hamur/src/cli/output.ts"

const TIMEOUT = 60_000
const BIN = join(import.meta.dir, "../../hamur/bin/hamur.ts")
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function appOf(files: Record<string, string>, config = `{ preset: "bun", use: [db()] }`): Promise<FakeApp> {
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, ...files },
    `import db from "@hamur/db";\nimport { defineConfig } from "hamur";\nexport default defineConfig(({ mode }) => ({ framework: "fake", ...${config} }));`,
  )
  apps.push(app)
  await linkPackages(app.root)
  await loadRows(["HAMUR_E5501"], app.root)
  return app
}

async function hamur(...args: string[]): Promise<{ code: number; out: string; err: string }> {
  const child = Bun.spawn([process.execPath, BIN, "db", ...args], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [code, out, err] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ])
  return { code, out: out.trim(), err: err.trim() }
}

const INIT = "create table todos (id integer primary key, title text not null);\n"

test(
  "migrate applies each file once; status lists applied and pending; new writes the next numbered file",
  async () => {
    const app = await appOf({
      "server/db/migrations/0001_init.sql": INIT,
      "server/db/migrations/0002_add_tags.sql": "alter table todos add column tags text;\n",
    })
    const first = await hamur("migrate", app.root)
    expect(first.code).toBe(0)
    expect(first.out.split("\n")).toEqual([
      expect.stringMatching(/^Applied 0001_init \(\d+ ms\)$/),
      expect.stringMatching(/^Applied 0002_add_tags \(\d+ ms\)$/),
      '2 migrations applied to "default"',
    ])
    expect(await hamur("migrate", app.root)).toEqual({ code: 0, out: 'No pending migrations on "default"', err: "" })

    expect(await hamur("new", "add_index", app.root)).toEqual({
      code: 0,
      out: "Created server/db/migrations/0003_add_index.sql",
      err: "",
    })
    expect(await readFile(join(app.root, "server/db/migrations/0003_add_index.sql"), "utf8")).toBe("-- add_index\n")
    const status = await hamur("status", app.root)
    expect(status.code).toBe(0)
    expect(status.out.split("\n")).toEqual([
      expect.stringMatching(/^0001_init {2}applied {2}\d{4}-\d\d-\d\dT[\d:.]+Z$/),
      expect.stringMatching(/^0002_add_tags {2}applied {2}\d{4}-\d\d-\d\dT[\d:.]+Z$/),
      "0003_add_index  pending",
    ])
    expect((await hamur("migrate", app.root)).out.split("\n").at(-1)).toBe('1 migration applied to "default"')
  },
  TIMEOUT,
)

test(
  "a broken file, a changed applied file, a bad name and a bad command exit 1 with their messages",
  async () => {
    const app = await appOf({
      "server/db/migrations/0001_init.sql": INIT,
      "server/db/migrations/0002_add.sql": "this is not sql;\n",
    })
    const broken = await hamur("migrate", app.root)
    expect(broken.code).toBe(1)
    expect(broken.out).toMatch(/^Applied 0001_init \(\d+ ms\)$/)
    expect(broken.err).toBe(failureText("HAMUR_E5539", 'Migration 0002_add.sql failed: near "this": syntax error'))

    await app.write("server/db/migrations/0002_add.sql", "alter table todos add column tags text;\n")
    await app.write("server/db/migrations/0001_init.sql", `${INIT}-- edited\n`)
    expect(await hamur("migrate", app.root)).toEqual({
      code: 1,
      out: "",
      err: "error: Migration 0001_init.sql changed after it was applied",
    })
    expect((await hamur("status", app.root)).out.split("\n").slice(0, 2)).toEqual([
      "0001_init  changed",
      "0002_add  pending",
    ])

    expect(await hamur("new", "Add users!", app.root)).toEqual({
      code: 1,
      out: "",
      err: `${failureText("HAMUR_E5504", 'Migration name "Add users!" may hold only a-z, 0-9 and _')}`,
    })
    expect(await hamur("up", app.root)).toEqual({
      code: 2,
      out: "next: hamur db --help   (lists its flags)",
      err: `${failureText("HAMUR_E0073", 'Unknown command "hamur db up"; use migrate, status or new')}`,
    })
    expect(await hamur("migrate", "--connection", "analytics", app.root)).toEqual({
      code: 1,
      out: "",
      err: `${failureText("HAMUR_E5502", 'No database "analytics": set db.connections.analytics in hamur.config.ts')}`,
    })
  },
  TIMEOUT,
)

test(
  "--prod uses the production config; an app without the module is told to add it",
  async () => {
    const app = await appOf(
      { "server/db/migrations/0001_init.sql": INIT },
      `{ preset: "bun", use: [db(mode === "production" ? { connections: { default: { connector: "bun-sqlite", path: ".data/prod.sqlite" } } } : {})] }`,
    )
    expect((await hamur("migrate", "--prod", app.root)).out.split("\n").at(-1)).toBe('1 migration applied to "default"')
    expect((await hamur("status", app.root)).out).toBe("0001_init  pending")
    expect((await hamur("status", "--prod", app.root)).out).toMatch(/^0001_init {2}applied/)

    const bare = await appOf({}, `{ preset: "bun" }`)
    expect(await hamur("status", bare.root)).toEqual({
      code: 1,
      out: "",
      err: `${failureText("HAMUR_E5501", "hamur db needs @hamur/db: bun add @hamur/db, then add it to modules")}`,
    })
  },
  TIMEOUT,
)

test(
  "migrate and status on a d1 connection name wrangler and exit 0; the other connections run",
  async () => {
    const config = `{ preset: "cloudflare", use: [db({ connections: { default: { connector: "d1", binding: "DB" }, local: { connector: "bun-sqlite", path: ".data/local.sqlite" } } })] }`
    const app = await appOf(
      { "server/db/migrations/0001_init.sql": INIT, "server/db/migrations/local/0001_init.sql": INIT },
      config,
    )
    const migrated = await hamur("migrate", app.root)
    expect(migrated.code).toBe(0)
    expect(migrated.out.split("\n")).toEqual([
      "db.connections.default uses d1; run wrangler d1 migrations apply or list",
      expect.stringMatching(/^Applied 0001_init \(\d+ ms\)$/),
      '1 migration applied to "local"',
    ])
    expect(await hamur("status", "--connection", "default", app.root)).toEqual({
      code: 0,
      out: "db.connections.default uses d1; run wrangler d1 migrations apply or list",
      err: "",
    })
  },
  TIMEOUT,
)
