import { afterEach, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { loadRows } from "../../hamur/src/cli/diagnostic.ts"
import { failureText } from "../../hamur/src/cli/output.ts"
import { MIGRATIONS_DIR } from "./build/migrations.ts"
import { collectionTypes } from "./build/types.ts"
import { readMigrations } from "../../db/src/build/migrations.ts"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import { migrate } from "../../db/src/runtime/migrate.ts"
import { createApp, type FakeApp } from "../../../tests/utils/app.ts"
import { openSqlite } from "../../../tests/utils/sqlite.ts"

const PACKAGES = join(import.meta.dir, "../..")
const BIN = join(PACKAGES, "hamur/bin/hamur.ts")
const TIMEOUT = 120_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const hamur = (...args: string[]) => hamurIn(process.cwd(), ...args)

async function hamurIn(cwd: string, ...args: string[]) {
  const proc = Bun.spawn([process.execPath, BIN, ...args, "--format", "text"], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { out: out.trim(), err: err.trim(), code }
}

const DB = '{ connections: { default: { connector: "bun-sqlite", path: ".data/site.sqlite" } } }'

const config = (framework: string, calls: string[], cms: string, db: string, rest: string) => {
  const imports = calls
    .map((name) => `import ${name} from ${JSON.stringify(join(PACKAGES, name, "src/index.ts"))}`)
    .join("\n")
  return `${imports}
import { defineConfig } from ${JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts"))}
export default defineConfig(() => ({ ${rest}framework: "${framework}", use: [${calls.map((name) => `${name}(${name === "db" ? db : name === "cms" ? cms : ""})`).join(", ")}] }))`
}

async function appOf(
  calls: string[],
  installed: boolean,
  framework = "html",
  cms = "",
  db = DB,
  rest = "",
): Promise<FakeApp> {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "content.config.ts": 'export default { collections: { blog: { type: "page", source: "blog/**/*.md" } } }',
    },
    config(framework, calls, cms, db, rest),
  )
  apps.push(app)
  await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
  for (const name of ["adapter-html", "content", "db", "auth", "blob", ...(installed ? ["cms"] : [])])
    await symlink(join(PACKAGES, name), join(app.root, "node_modules/@hamur", name))
  return app
}

test(
  "hamur cms migrate applies the CMS tables to cms.connection",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob", "cms"], true)
    const result = await hamur("cms", "migrate", app.root)
    expect(result.err).toBe("")
    expect(result.code).toBe(0)
    expect(result.out).toContain("0001_tenants")
    const sqlite = openSqlite(join(app.root, ".data/site.sqlite"), { readonly: true })
    const tables = sqlite
      .query<{ name: string }, []>(
        "select name from sqlite_master where type = 'table' and name like 'cms_%' order by name",
      )
      .all()
      .map((row) => row.name)
    sqlite.close()
    const dir = join(MIGRATIONS_DIR, "sqlite")
    const files = await Promise.all((await readdir(dir)).map((name) => readFile(join(dir, name), "utf8")))
    const named = (statement: RegExp) => files.flatMap((sql) => [...sql.matchAll(statement)].map(([, name]) => name!))
    const renamed = named(/^alter table (\w+) rename to/gm)
    const made = new Set(named(/^create table (\w+)/gm).filter((name) => !renamed.includes(name)))
    expect(made.size).toBeGreaterThan(18)
    expect(tables).toEqual([...made].toSorted())
  },
  TIMEOUT,
)

test(
  "hamur cms migrate --all-tenants brings the database of each site to the last migration, and one that fails stops no other",
  async () => {
    const app = await appOf(
      ["content", "db", "auth", "blob", "cms"],
      true,
      "html",
      '{ tenancy: { baseDomain: "sites.example.com", isolation: "database" } }',
    )
    expect((await hamur("cms", "migrate", app.root)).code).toBe(0)
    const shared = openSqlite(join(app.root, ".data/site.sqlite"))
    for (const [id, isolation] of [
      ["one", "database"],
      ["rows", "rows"],
      ["two", "database"],
    ] as const)
      shared.run(
        "insert into cms_tenants (id, slug, name, plan, status, settings, created_at, isolation) values (?, ?, ?, 'free', 'active', '{}', '2026-12-18T10:00:00.000Z', ?)",
        [id, id, id, isolation],
      )
    shared.close()
    const files = await readMigrations(join(MIGRATIONS_DIR, "sqlite"), "cms")
    const fileOf = (id: string) => join(app.root, ".data/tenants", `${id}.sqlite`)
    for (const id of ["one", "two"]) {
      const db = createDatabase(id, "sqlite", () => openBunSqlite({ name: id, dialect: "sqlite", path: fileOf(id) }))
      await db.exec(`create table _hamur_cms_site as select '${id}' as id`)
      await migrate(db, files.slice(0, -1))
      await db.close()
    }

    expect((await hamur("cms", "migrate", app.root)).out).not.toContain("site ")
    const all = () => hamur("cms", "migrate", "--all-tenants", app.root)
    const linesOf = ({ out }: { out: string }) => out.split("\n").filter((line) => /^(site "|\d+ sites? )/.test(line))
    const first = await all()
    expect([linesOf(first), first.code]).toEqual([
      ['site "one": applied 1 migration', 'site "two": applied 1 migration', "2 sites are at the last migration"],
      0,
    ])
    const again = await all()
    expect([linesOf(again), again.code]).toEqual([
      ['site "one": up to date', 'site "two": up to date', "2 sites are at the last migration"],
      0,
    ])

    await rm(fileOf("one"))
    const broken = await all()
    expect([linesOf(broken), broken.code]).toEqual([
      [
        'site "one": failed: the database of site "one" cannot be used: .data/tenants/one.sqlite is not there; run the command in the directory the server runs in, or restore the file from a backup',
        'site "two": up to date',
        "1 site is at the last migration, 1 failed: one",
      ],
      1,
    ])
    expect(await Bun.file(fileOf("one")).exists()).toBe(false)

    await cp(fileOf("two"), fileOf("one"))
    expect(linesOf(await all())[0]).toBe(
      'site "one": failed: the database of site "one" cannot be used: it is the database of site "two"',
    )
  },
  TIMEOUT,
)

const REPO = join(PACKAGES, "..")

/** What tsc says of the app's `server/titles.ts`, of the pulled types and of the sources they import. */
async function typecheck(root: string): Promise<string[]> {
  await Bun.write(
    join(root, "tsconfig.check.json"),
    JSON.stringify({
      extends: join(REPO, "tsconfig/core.json"),
      compilerOptions: { tsBuildInfoFile: null, typeRoots: [join(REPO, "node_modules/@types")] },
      include: ["server/titles.ts", ".hamur/types/cms.d.ts", ".hamur/types/content.d.ts"],
      exclude: [],
    }),
  )
  const proc = Bun.spawn(
    [process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.check.json", "--pretty", "false"],
    { cwd: root, stdout: "pipe", stderr: "pipe" },
  )
  const lines = (await new Response(proc.stdout).text()).split("\n")
  const errors = lines.filter((line) => /error TS\d+/.test(line)).map((line) => line.replace(/\(\d+,/, "("))
  expect((await proc.exited) === 0).toBe(errors.length === 0)
  return errors
}

const serverFile = (rows: string, name = "events") => `import { queryCollection } from "@hamur/content/server"
import type { HamurEvent } from "hamur/server"

export async function titles(event: HamurEvent) {
  const events = await queryCollection(event, "${name}").all()
  ${rows}
}
`

test(
  "hamur cms pull writes the types of the collections made in the admin, which tsc checks a server file against",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob", "cms"], true)
    expect((await hamur("cms", "migrate", app.root)).code).toBe(0)
    const sqlite = openSqlite(join(app.root, ".data/site.sqlite"))
    const now = new Date().toISOString()
    const schema = {
      type: "object",
      properties: { title: { type: "string" }, kind: { enum: ["talk", "party"] }, seats: { type: "integer" } },
      required: ["title"],
    }
    const insert = sqlite.prepare(
      "insert into cms_collections (tenant_id, name, type, singleton, schema, version, created_at, updated_at) values (?, ?, 'page', 0, ?, 1, ?, ?)",
    )
    insert.run("base", "events", JSON.stringify(schema), now, now)
    insert.run("base", "blog", JSON.stringify(schema), now, now)
    insert.run("other", "theirs", JSON.stringify(schema), now, now)
    sqlite.close()
    const result = await hamur("cms", "pull", app.root)
    expect([result.err, result.code]).toEqual(["", 0])
    expect(result.out).toContain("Wrote .hamur/types/cms.d.ts: events")
    const types = await Bun.file(join(app.root, ".hamur/types/cms.d.ts")).text()
    expect(types).toContain('title: string; kind?: "talk" | "party"; seats?: number')
    expect(types).not.toMatch(/blog|theirs/)
    await app.write(
      "server/titles.ts",
      serverFile(
        'const { collection, title }: { collection: "events"; title: string } = events[0]!; return [collection, title]',
      ),
    )
    expect(await typecheck(app.root)).toEqual([])
    expect(await Bun.file(join(app.root, ".hamur/types/content.d.ts")).text()).toContain("blog")
    await app.write("server/titles.ts", serverFile("const seats: string = events[0]!.kind; return seats"))
    expect((await typecheck(app.root)).join("\n")).toContain("server/titles.ts(")
    for (const [name, known] of [
      ["blog", true],
      ["blgo", false],
      ["evnts", false],
    ] as const) {
      await app.write("server/titles.ts", serverFile("return events.length", name))
      const errors = await typecheck(app.root)
      expect([name, errors.length === 0]).toEqual([name, known])
      if (!known) expect(errors.join("\n")).toContain("No overload matches this call")
    }
    await app.write("content.config.ts", "export default { collections: {} }")
    expect((await hamur("typegen", app.root)).code).toBe(0)
    for (const [name, errors] of [
      ["events", 0],
      ["evnts", 1],
    ] as const) {
      await app.write("server/titles.ts", serverFile("return events.length", name))
      expect([name, (await typecheck(app.root)).length]).toEqual([name, errors])
    }
    const emptied = openSqlite(join(app.root, ".data/site.sqlite"))
    emptied.run("delete from cms_collections")
    emptied.close()
    expect((await hamur("cms", "pull", app.root)).code).toBe(0)
    expect((await typecheck(app.root)).join("\n")).toContain("server/titles.ts(")
    await app.write("server/titles.ts", "export {}")
    expect(await typecheck(app.root)).toEqual([])
  },
  TIMEOUT,
)

test(
  "until a pull every other name is a CmsEntry, also once tenancy is off again; after it a name it did not write is an error",
  async () => {
    const app = await appOf(
      ["content", "db", "auth", "blob", "cms"],
      true,
      "html",
      "process.env.CMS_TENANTS ? { tenancy: { baseDomain: 'example.com' } } : {}",
    )
    const typed = async (name: string) => {
      await app.write("server/titles.ts", serverFile("return events.length", name))
      return (await typecheck(app.root)).length === 0
    }
    expect((await hamur("typegen", app.root)).code).toBe(0)
    expect([await typed("events"), await typed("blog")]).toEqual([true, true])
    process.env.CMS_TENANTS = "1"
    try {
      expect((await hamur("typegen", app.root)).code).toBe(0)
    } finally {
      delete process.env.CMS_TENANTS
    }
    expect((await hamur("cms", "migrate", app.root)).code).toBe(0)
    expect((await hamur("cms", "pull", app.root)).out).toBe(
      "Wrote .hamur/types/cms.d.ts; the site has no collection made in the admin",
    )
    for (let round = 0; round < 2; round++) {
      expect([await typed("events"), await typed("blog")]).toEqual([false, true])
      expect((await hamur("typegen", app.root)).code).toBe(0)
    }
  },
  TIMEOUT,
)

test("the type of an item keeps its id when the schema is a union", () => {
  const schema = { type: "object", enum: [{ kind: "talk" }, { kind: "party" }] }
  expect(
    collectionTypes([{ name: "events", type: "page", singleton: false, version: 1, read: "everyone", schema }]),
  ).toContain('body?: unknown } & ({ kind: "talk" } | { kind: "party" })\n')
})

test(
  "hamur cms pull names the file it wrote below build.dir",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob", "cms"], true, "html", "", DB, 'buildDir: "gen", ')
    expect((await hamur("cms", "migrate", app.root)).code).toBe(0)
    expect((await hamur("cms", "pull", app.root)).out).toBe(
      "Wrote gen/types/cms.d.ts; the site has no collection made in the admin",
    )
    expect(await Bun.file(join(app.root, "gen/types/cms.d.ts")).exists()).toBe(true)
  },
  TIMEOUT,
)

test(
  "hamur cms pull reads the connection hamur cms migrate writes, its dev when it has one, and applies no migration",
  async () => {
    const app = await appOf(
      ["content", "db", "auth", "blob", "cms"],
      true,
      "html",
      "",
      '{ migrate: "build", connections: { default: { connector: "bun-sqlite", path: ".data/site.sqlite", dev: { connector: "bun-sqlite", path: ".data/dev.sqlite" } } } }',
    )
    expect((await hamur("cms", "migrate", app.root)).code).toBe(0)
    const sqlite = openSqlite(join(app.root, ".data/dev.sqlite"))
    sqlite.run(
      "insert into cms_collections (tenant_id, name, type, singleton, schema, version, created_at, updated_at) values ('base', 'events', 'page', 0, '{}', 1, '', '')",
    )
    await app.write("server/db/migrations/0001_later.sql", "create table later (id integer);\n")
    const result = await hamur("cms", "pull", app.root)
    const later = sqlite.query("select name from sqlite_master where name = 'later'").all()
    sqlite.close()
    expect([result.err, result.out]).toEqual(["", "Wrote .hamur/types/cms.d.ts: events"])
    expect(later).toEqual([])
    expect(await Bun.file(join(app.root, ".data/site.sqlite")).exists()).toBe(false)
  },
  TIMEOUT,
)

test(
  "--prod uses the connection of a build, with the production config and .env.production",
  async () => {
    const app = await appOf(
      ["content", "db", "auth", "blob", "cms"],
      true,
      "html",
      "",
      '{ connections: { default: { connector: "bun-sqlite", path: process.env.SITE_DB ?? ".data/unset.sqlite", dev: { connector: "bun-sqlite", path: ".data/dev.sqlite" } } } }',
    )
    await app.write(".env.production", "SITE_DB=.data/live.sqlite\n")
    for (const [flags, file, name] of [
      [[], "dev", "drafts"],
      [["--prod"], "live", "events"],
    ] as const) {
      const migrated = await hamur("cms", "migrate", ...flags, app.root)
      expect([migrated.err, migrated.code]).toEqual(["", 0])
      const sqlite = openSqlite(join(app.root, `.data/${file}.sqlite`))
      sqlite.run(
        "insert into cms_collections (tenant_id, name, type, singleton, schema, version, created_at, updated_at) values ('base', ?, 'page', 0, '{}', 1, '', '')",
        [name],
      )
      sqlite.close()
    }
    await app.write("server/db/migrations/0001_later.sql", "create table later (id integer);\n")
    expect(await hamur("cms", "pull", "--prod", app.root)).toEqual({
      code: 0,
      err: "",
      out: "Wrote .hamur/types/cms.d.ts: events",
    })
    expect(await Bun.file(join(app.root, ".hamur/types/cms.d.ts")).text()).toContain("events")
    const live = openSqlite(join(app.root, ".data/live.sqlite"), { readonly: true })
    expect(live.query("select name from sqlite_master where name = 'later'").all()).toEqual([])
    live.close()
    expect((await hamur("cms", "pull", app.root)).out).toBe("Wrote .hamur/types/cms.d.ts: drafts")
    expect(await Bun.file(join(app.root, ".data/unset.sqlite")).exists()).toBe(false)
  },
  TIMEOUT,
)

test(
  "hamur cms pull --prod of a d1 connection names the binding; migrate names wrangler",
  async () => {
    const app = await appOf(
      ["content", "db", "auth", "blob", "cms"],
      true,
      "html",
      "",
      '{ connections: { default: { connector: "d1", binding: "DB", dev: { connector: "bun-sqlite", path: ".data/dev.sqlite" } } } }',
      'preset: "cloudflare", ',
    )
    const pulled = await hamur("cms", "pull", "--prod", app.root)
    expect(pulled.code).toBe(1)
    expect(pulled.err).toContain('db.connections.default uses the d1 binding "DB"')
    expect((await hamur("cms", "migrate", "--prod", app.root)).out).toBe(
      "db.connections.default uses d1; run wrangler d1 migrations apply or list",
    )
  },
  TIMEOUT,
)

test(
  "with tenants hamur cms pull fails, and every other name is a CmsEntry",
  async () => {
    const app = await appOf(
      ["content", "db", "auth", "blob", "cms"],
      true,
      "html",
      '{ tenancy: { baseDomain: "example.com" } }',
    )
    const result = await hamur("cms", "pull", app.root)
    expect(result.code).toBe(1)
    expect(result.err).toContain(
      "hamur cms pull needs cms.tenancy: false; with tenants the collections made in the admin belong to each site",
    )
    expect((await hamur("typegen", app.root)).code).toBe(0)
    await app.write(
      "server/titles.ts",
      serverFile(
        "const { collection, data }: { collection: string; data?: unknown } = events[0]!; return [collection, data]",
      ),
    )
    expect(await typecheck(app.root)).toEqual([])
  },
  TIMEOUT,
)

test(
  "hamur cms init copies cms.cedar alone to server/policies/ and keeps a copy that is there",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob", "cms"], true)
    const created = await hamur("cms", "init", app.root)
    expect([created.code, created.err]).toEqual([0, ""])
    expect(created.out).toEndWith("Created server/policies/cms.cedar")
    const copy = join(app.root, "server/policies/cms.cedar")
    const shipped = await Bun.file(join(import.meta.dir, "server/policies/cms.cedar")).text()
    expect(await Bun.file(copy).text()).toBe(shipped)
    expect(await Bun.file(join(app.root, "server/policies/cms.cedarschema")).exists()).toBe(false)
    const own = `${shipped}\n// edited\n`
    await app.write("server/policies/cms.cedar", own)
    const kept = await hamur("cms", "init", app.root)
    expect([kept.code, kept.err]).toEqual([0, ""])
    expect(kept.out).toEndWith("Kept server/policies/cms.cedar: it exists already")
    expect(await Bun.file(copy).text()).toBe(own)
  },
  TIMEOUT,
)

test(
  "without @hamur/cms installed the command names the package",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob"], false)
    const result = await hamur("cms", "migrate", app.root)
    expect(result.code).toBe(1)
    expect(result.err).toContain(
      "HAMUR_E0102 hamur cms needs @hamur/cms (bun add @hamur/cms, then add its call to use)",
    )
  },
  TIMEOUT,
)

test(
  "installed but not in use, it says to add cms() to use",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob"], true)
    await loadRows(["HAMUR_E7114"], app.root)
    const result = await hamur("cms", "migrate", app.root)
    expect(result.code).toBe(1)
    expect(result.err).toBe(
      failureText("HAMUR_E7114", "hamur cms needs @hamur/cms: bun add @hamur/cms, then add cms() to use"),
    )
  },
  TIMEOUT,
)

test.each([[["--to", "site.tar.gz"]], [["--to=site.tar.gz"]]])(
  "hamur cms export writes %j where it was typed, not in the app's folder",
  async (to) => {
    const app = await appOf(["content", "db", "auth", "blob", "cms"], true)
    const name = "2026-12-18T10-00-00-000Z.tar.gz"
    const item = { name, bytes: 11, createdAt: "", url: "/archive" }
    await using server = Bun.serve({
      port: 0,
      fetch: (request) =>
        request.url.endsWith("/archive")
          ? new Response("the archive")
          : Response.json(request.method === "POST" ? { name } : { items: [item] }),
    })
    const folder = await realpath(await mkdtemp(join(tmpdir(), "cms-cli-")))
    try {
      const site = ["--site", `http://localhost:${server.port}`, "--token", "t"]
      const result = await hamurIn(folder, "cms", "export", app.root, ...to, ...site)
      expect([result.err, result.code]).toEqual(["", 0])
      expect(result.out).toContain(`Wrote ${join(folder, "site.tar.gz")}`)
      expect(await readFile(join(folder, "site.tar.gz"), "utf8")).toBe("the archive")
      expect(await readdir(app.root)).not.toContain("site.tar.gz")
    } finally {
      await rm(folder, { recursive: true, force: true })
    }
  },
  TIMEOUT,
)

test(
  "hamur cms import reads the file where it was typed, and asks the site --to names",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob", "cms"], true)
    const calls: string[] = []
    await using server = Bun.serve({
      port: 0,
      fetch(request) {
        calls.push(new URL(request.url).pathname)
        return Response.json({ message: "Unauthorized" }, { status: 401 })
      },
    })
    const folder = await realpath(await mkdtemp(join(tmpdir(), "cms-cli-")))
    try {
      await cp(join(import.meta.dir, "../tests/fixtures/wordpress.xml"), join(folder, "export.xml"))
      const dry = await hamurIn(folder, "cms", "import", "wxr", "export.xml", app.root, "--dry-run")
      expect([dry.err, dry.code]).toEqual(["", 0])
      expect(dry.out).toContain("would import 6 posts, 3 pages, 2 media; 1 shortcode left as text")
      const origin = `http://localhost:${server.port}`
      await loadRows(["HAMUR_E7134"], app.root)
      const to = ["--to", origin, "--token", "t"]
      const real = await hamurIn(folder, "cms", "import", "wxr", "export.xml", app.root, ...to)
      expect(real.code).toBe(1)
      expect(real.err).toBe(failureText("HAMUR_E7134", `hamur cms import: ${origin} answered 401: Unauthorized`))
      expect(calls).toEqual(["/admin/api/collections"])
    } finally {
      await rm(folder, { recursive: true, force: true })
    }
  },
  TIMEOUT,
)

test(
  "another subcommand is refused",
  async () => {
    const app = await appOf(["content", "db", "auth", "blob", "cms"], true)
    const result = await hamur("cms", "sync", app.root)
    expect(result.code).toBe(2)
    expect(result.err).toBe(
      failureText("HAMUR_E0073", 'Unknown command "hamur cms sync"; use init, migrate, pull, export or import'),
    )
  },
  TIMEOUT,
)
