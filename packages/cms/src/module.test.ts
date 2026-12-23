import { afterEach, expect, test } from "bun:test"
import { mkdir, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { accessFingerprint, diagnostic, servesTenants } from "hamur/kit"
import { createContext } from "../../hamur/src/build/context.ts"
import { handlerRouteRecords } from "../../hamur/src/build/functions.ts"
import type { DevChange } from "../../hamur/src/build/context.ts"
import { kitState } from "../../hamur/src/kit/context.ts"
import { createApp, type FakeApp } from "../../../tests/utils/app.ts"
import { loadMigrations } from "../../db/src/build/migrations.ts"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import { resolvedOptions } from "../../db/src/module.ts"
import { sitemapSourcesOf } from "../../seo/src/build/sources.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import { migrate } from "../../db/src/runtime/migrate.ts"
import module from "./index.ts"
import { MIGRATIONS_DIR } from "./build/migrations.ts"

const PACKAGES = join(import.meta.dir, "../..")
const TIMEOUT = 60_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const DB = (connections: string) => `db({ connections: ${connections} })`
const SQLITE = DB('{ default: { connector: "bun-sqlite", path: ":memory:" } }')

const CALLS: Record<string, string> = {
  content: "content()",
  db: SQLITE,
  auth: "auth()",
  blob: "blob()",
}

/** An app on the html adapter whose `use` is the given calls, in order, and `cms(options)` after them. */
async function appOf(calls: string[], cms = "cms()", files: Record<string, string> = {}): Promise<FakeApp> {
  const imports = ["content", "db", "auth", "blob", "cms", "seo", "mail", "notifications", "image"]
    .map((name) => `import ${name} from ${JSON.stringify(join(PACKAGES, name, "src/index.ts"))}`)
    .join("\n")
  const config = `${imports}
import { defineConfig } from ${JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts"))}
import { defineModule } from ${JSON.stringify(join(PACKAGES, "hamur/src/kit/index.ts"))}
import { addImageBlobStore } from ${JSON.stringify(join(PACKAGES, "image/src/index.ts"))}
export default defineConfig(() => ({ framework: "html", use: [${[...calls, cms].join(", ")}] }))`
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "content.config.ts": 'export default { collections: { blog: { type: "page", source: "blog/**/*.md" } } }',
      ...files,
    },
    config,
  )
  apps.push(app)
  await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
  for (const name of ["adapter-html", "blob", "image"])
    await symlink(join(PACKAGES, name), join(app.root, "node_modules/@hamur", name))
  return app
}

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => "",
    (error: Error) => error.message,
  )

const dirsOf = async (app: FakeApp) => {
  const hamur = await createContext({ rootDir: app.root })
  const dirs: Array<{ connection: string; dir: string; namespace?: string }> = []
  await hamur.hooks.callHook("db:migrations:dirs", dirs)
  return dirs
}

test("the module is named cms", () => {
  expect(module.meta).toEqual({ name: "cms", hooks: ["cms:extensions"] })
})

test(
  "the module adds its tasks and runs cms:due every minute and cms:purge every night, after the app's own tasks of those expressions",
  async () => {
    const app = await appOf(Object.values(CALLS), "cms()", {
      "server/tasks/ping.ts":
        'import { defineTask } from "hamur/server"\nexport default defineTask({ run: () => "pong" })\n',
    })
    const plain = await createContext({ rootDir: app.root })
    expect(plain.tasks.map(({ name }) => name).filter((name) => name.startsWith("cms:"))).toEqual([
      "cms:announce",
      "cms:due",
      "cms:export",
      "cms:purge",
      "cms:search",
    ])
    expect(plain.options.scheduledTasks).toEqual({ "* * * * *": ["cms:due"], "30 3 * * *": ["cms:purge"] })
    const shared = await createContext({
      rootDir: app.root,
      overrides: { scheduledTasks: { "* * * * *": "ping", "30 3 * * *": ["ping"], "@daily": "ping" } },
    })
    expect(shared.options.scheduledTasks).toEqual({
      "* * * * *": ["ping", "cms:due"],
      "30 3 * * *": ["ping", "cms:purge"],
      "@daily": "ping",
    })
  },
  TIMEOUT,
)

test(
  "the module declares cms.published, cms.unpublished and cms.usage, which an app listener names",
  async () => {
    const app = await appOf(Object.values(CALLS), "cms()", {
      "server/listeners/notify.ts":
        'import { defineListener } from "hamur/server"\nexport default defineListener({ on: "cms.published", run() {} })\n',
    })
    const hamur = await createContext({ rootDir: app.root })
    expect(hamur.appEvents.files).toEqual([
      {
        file: join(import.meta.dir, "events.ts"),
        names: ["cms.published", "cms.unpublished", "cms.usage"],
        module: "cms",
      },
    ])
    expect(hamur.appEvents.listeners.map(({ name, on }) => [name, on])).toEqual([["notify", "cms.published"]])
  },
  TIMEOUT,
)

test(
  "cms:purge runs once a night with cms.tenancy too, and gets cms.retentionDays",
  async () => {
    const app = await appOf(Object.values(CALLS), TENANCY)
    const hamur = await createContext({ rootDir: app.root })
    expect(hamur.options.scheduledTasks).toEqual({ "* * * * *": ["cms:due"], "30 3 * * *": ["cms:purge"] })
    expect(await hamur.vfs.source("#hamur/cms/publish", "server")).toContain("retentionDays = 30")
    const own = await createContext({ rootDir: (await appOf(Object.values(CALLS), "cms({ retentionDays: 7 })")).root })
    expect(await own.vfs.source("#hamur/cms/publish", "server")).toContain("retentionDays = 7")
  },
  TIMEOUT,
)

test(
  "on cloudflare-pages, which has no cron triggers, nothing is scheduled; on bun both tasks are",
  async () => {
    const app = await appOf(Object.values(CALLS))
    const pages = await createContext({ rootDir: app.root, overrides: { preset: "cloudflare-pages" } })
    expect(pages.options.scheduledTasks).toEqual({})
    expect(pages.tasks.map(({ name }) => name)).toContain("cms:due")
    const bun = await createContext({ rootDir: app.root, overrides: { preset: "bun" } })
    expect(bun.options.scheduledTasks).toEqual({ "* * * * *": ["cms:due"], "30 3 * * *": ["cms:purge"] })
  },
  TIMEOUT,
)

test(
  "on the static preset nothing is scheduled: the admin deployment's server sweeps",
  async () => {
    const app = await appOf(Object.values(CALLS))
    const hamur = await createContext({ rootDir: app.root, overrides: { preset: "static" } })
    expect(hamur.options.scheduledTasks).toEqual({})
    expect(hamur.tasks.map(({ name }) => name)).toContain("cms:due")
  },
  TIMEOUT,
)

test(
  "its migrations join the folders of db for the connection, by the connection's dialect",
  async () => {
    const app = await appOf(Object.values(CALLS))
    expect(await dirsOf(app)).toEqual([
      { connection: "default", dir: join(MIGRATIONS_DIR, "sqlite"), namespace: "cms" },
    ])
  },
  TIMEOUT,
)

test(
  "an app's own 0001_init and the cms files migrate on sqlite, each under its own numbers",
  async () => {
    const app = await appOf(Object.values(CALLS), "cms()", {
      "server/db/migrations/0001_init.sql": "create table todos (id integer primary key);\n",
      "server/db/migrations/0002_link.sql":
        "alter table todos add column tenant_id text references cms_tenants (id);\n",
    })
    const hamur = await createContext({ rootDir: app.root })
    const migrations = (await loadMigrations(hamur, resolvedOptions.get(hamur)!)).default!
    const db = createDatabase("default", "sqlite", () =>
      openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
    )
    try {
      expect((await migrate(db, migrations)).map((m) => `${m.namespace ?? "app"}:${m.file}`)).toEqual([
        "cms:0001_tenants.sql",
        "cms:0002_content.sql",
        "cms:0003_media.sql",
        "cms:0004_site.sql",
        "cms:0005_redirect_target.sql",
        "cms:0006_redirect_rules.sql",
        "cms:0007_menu_writes.sql",
        "cms:0008_search_asks.sql",
        "cms:0009_retries.sql",
        "cms:0010_settings_version.sql",
        "cms:0011_end_announced.sql",
        "cms:0012_domain_claims.sql",
        "cms:0013_media_uploads.sql",
        "cms:0014_removed_tenants.sql",
        "cms:0015_usage_counts.sql",
        "cms:0016_translations.sql",
        "cms:0017_submissions_age.sql",
        "cms:0018_comments.sql",
        "cms:0019_site_databases.sql",
        "cms:0020_collection_read.sql",
        "cms:0021_typing.sql",
        "cms:0022_admin_lists.sql",
        "app:0001_init.sql",
        "app:0002_link.sql",
      ])
      expect(await migrate(db, migrations)).toEqual([])
      const entries = await db.sql<{
        detail: string
      }>`explain query plan select id from cms_entries where tenant_id = 'base' and collection = 'posts' and hidden = 0 and trashed_at is null order by updated_at desc, id desc limit 51`
      const media = await db.sql<{
        detail: string
      }>`explain query plan select id from cms_media where tenant_id = 'base' and status = 'ready' and trashed_at is null order by created_at desc, id desc limit 51`
      for (const plan of [entries, media]) expect(plan.map((row) => row.detail).join(" ")).not.toContain("TEMP B-TREE")
      const rows = await db.sql<{ id: string }>`select id from _hamur_migrations order by id`
      expect(rows.map((row) => row.id)).toEqual([
        "0001",
        "0002",
        "cms:0001",
        "cms:0002",
        "cms:0003",
        "cms:0004",
        "cms:0005",
        "cms:0006",
        "cms:0007",
        "cms:0008",
        "cms:0009",
        "cms:0010",
        "cms:0011",
        "cms:0012",
        "cms:0013",
        "cms:0014",
        "cms:0015",
        "cms:0016",
        "cms:0017",
        "cms:0018",
        "cms:0019",
        "cms:0020",
        "cms:0021",
        "cms:0022",
      ])
    } finally {
      await db.close()
    }
  },
  TIMEOUT,
)

test.each(["postgres", "mysql"] as const)(
  "a %s connection gets the migrations of its dialect",
  async (dialect) => {
    const app = await appOf(
      [
        CALLS.content!,
        DB(`{ cms: { connector: "client", dialect: "${dialect}", client: "./server/db/client.ts" } }`),
        CALLS.auth!,
        CALLS.blob!,
      ],
      'cms({ connection: "cms" })',
      { "server/db/client.ts": "export default {}" },
    )
    expect(await dirsOf(app)).toEqual([{ connection: "cms", dir: join(MIGRATIONS_DIR, dialect), namespace: "cms" }])
  },
  TIMEOUT,
)

test(
  "a connection db does not set fails the build",
  async () => {
    const app = await appOf(Object.values(CALLS), 'cms({ connection: "analytics" })')
    expect(await failure(createContext({ rootDir: app.root }))).toBe(
      diagnostic(
        { code: "HAMUR_E7102", message: 'cms.connection "analytics" is not a connection of db.connections' },
        {},
      ),
    )
  },
  TIMEOUT,
)

const D1 = DB('{ default: { connector: "d1", binding: "DB" } }')

test.each([
  [
    "cloudflare",
    D1,
    'cms({ tenancy: { baseDomain: "sites.example.com", isolation: "database" } })',
    "HAMUR_E7140",
    'cms.tenancy.isolation "database" needs the bun or node preset; on cloudflare a D1 database is a binding fixed at deploy, so every tenant shares the d1 connection',
  ],
  [
    "vercel",
    SQLITE,
    'cms({ tenancy: { baseDomain: "sites.example.com", isolation: "database" } })',
    "HAMUR_E7141",
    'cms.tenancy.isolation "database" needs the bun or node preset; the vercel preset has no local file for a database per tenant',
  ],
  [
    "netlify",
    SQLITE,
    'cms({ tenancy: { baseDomain: "sites.example.com", isolation: "database" } })',
    "HAMUR_E7141",
    'cms.tenancy.isolation "database" needs the bun or node preset; the netlify preset has no local file for a database per tenant',
  ],
  [
    "cloudflare",
    D1,
    'cms({ tenancy: { baseDomain: "sites.example.com" }, plans: { free: {}, own: { isolation: "database" } } })',
    "HAMUR_E7140",
    'cms.plans.own.isolation "database" needs the bun or node preset; on cloudflare a D1 database is a binding fixed at deploy, so every tenant shares the d1 connection',
  ],
] as const)(
  "a database per site fails the build on %s",
  async (preset, db, cms, code, message) => {
    const app = await appOf(Object.values({ ...CALLS, db }), cms)
    expect(await failure(createContext({ rootDir: app.root, overrides: { preset } }))).toBe(
      diagnostic({ code, message }, {}),
    )
  },
  TIMEOUT,
)

test(
  "the databases of the sites are files of cms.tenancy.dataDir, and schemas beside a Postgres connection with a url",
  async () => {
    const tenancy = 'tenancy: { baseDomain: "sites.example.com", isolation: "database"'
    const targetOf = async (db: string, cms: string, preset: "bun" | "node") => {
      const app = await appOf(Object.values({ ...CALLS, db }), cms)
      const hamur = await createContext({ rootDir: app.root, overrides: { preset } })
      const source = (await hamur.vfs.source("#hamur/cms/databases", "server"))!
      return /^export const target = (.*);$/m.exec(source)![1]!
    }
    expect(JSON.parse(await targetOf(SQLITE, `cms({ ${tenancy} } })`, "bun"))).toEqual({
      kind: "file",
      connector: "bun-sqlite",
      dir: ".data/tenants",
    })
    expect(JSON.parse(await targetOf(SQLITE, `cms({ ${tenancy}, dataDir: "/srv/sites" } })`, "node"))).toEqual({
      kind: "file",
      connector: "node-sqlite",
      dir: "/srv/sites",
    })
    const url = "postgres://db.example.com/app"
    const postgres = (more: string) => DB(`{ default: { connector: "bun-sql", dialect: "postgres"${more} } }`)
    expect(JSON.parse(await targetOf(postgres(`, url: "${url}"`), `cms({ ${tenancy} } })`, "bun"))).toEqual({
      kind: "schema",
      url,
    })
    expect(await failure(targetOf(postgres(""), `cms({ ${tenancy} } })`, "bun"))).toBe(
      diagnostic(
        {
          code: "HAMUR_E7142",
          message:
            'cms.tenancy.isolation "database" needs a url on db.connections.default: each site gets a schema of its own in that Postgres database',
        },
        {},
      ),
    )
  },
  TIMEOUT,
)

test.each(["content", "db", "auth", "blob"])(
  "without %s() in use the build fails and says so",
  async (name) => {
    const app = await appOf(
      Object.entries(CALLS)
        .filter(([key]) => key !== name)
        .map(([, call]) => call),
    )
    expect(await failure(createContext({ rootDir: app.root }))).toBe(
      diagnostic({ code: "HAMUR_E7113", message: `@hamur/cms needs @hamur/${name} in use; add ${name}() to use` }, {}),
    )
  },
  TIMEOUT,
)

test(
  "a wrong option fails the build before the modules are looked for",
  async () => {
    const app = await appOf([], "cms({ retentionDays: 0 })")
    expect(await failure(createContext({ rootDir: app.root }))).toBe(
      diagnostic({ code: "HAMUR_E7109", message: "cms.retentionDays must be a positive integer (got 0)" }, {}),
    )
  },
  TIMEOUT,
)

test(
  "a search collection that is not a collection with store db fails the build",
  async () => {
    const app = await appOf(Object.values(CALLS), 'cms({ search: { collections: ["blog"] } })')
    expect(await failure(createContext({ rootDir: app.root }))).toBe(
      diagnostic(
        { code: "HAMUR_E7110", message: 'cms.search.collections[0] "blog" is not a collection with store: "db"' },
        {},
      ),
    )
  },
  TIMEOUT,
)

test(
  "a search collection without a content.config.ts fails with the collection error",
  async () => {
    const { checkSearchCollections } = await import("./build/search.ts")
    const app = await appOf([])
    await rm(join(app.root, "content.config.ts"))
    expect(await failure(checkSearchCollections(app.root, ["posts"]))).toBe(
      diagnostic(
        { code: "HAMUR_E7110", message: 'cms.search.collections[0] "posts" is not a collection with store: "db"' },
        {},
      ),
    )
  },
  TIMEOUT,
)

test.each([
  [
    "a data collection",
    'type: "data", store: "db"',
    "HAMUR_E7121",
    'cms.search.collections[0] "posts" is not a page collection; only pages have sections',
  ],
  [
    "a collection with expose: false",
    'type: "page", store: "db", expose: false',
    "HAMUR_E7122",
    'cms.search.collections[0] "posts" is not exposed to the client (expose: false); the search index is served to the browser',
  ],
  [
    "a collection that not everyone reads",
    'type: "page", store: "db", read: "signedIn"',
    "HAMUR_E7144",
    'cms.search.collections[0] "posts" has read "signedIn"; a search index is one file for every visitor',
  ],
] as const)(
  "%s in cms.search.collections fails the build",
  async (_, posts, code, message) => {
    const app = await appOf(Object.values(CALLS), 'cms({ search: { collections: ["posts"] } })', {
      "content.config.ts": `export default { collections: { posts: { ${posts} } } }`,
    })
    expect(await failure(createContext({ rootDir: app.root }))).toBe(diagnostic({ code, message }, {}))
  },
  TIMEOUT,
)

test(
  "cms.search.collections reaches the server, the payload plugin and the browser's loaders on a server preset only",
  async () => {
    const app = await appOf(Object.values(CALLS), 'cms({ search: { collections: ["posts"], maxBytes: 1024 } })', {
      "content.config.ts": 'export default { collections: { posts: { type: "page", store: "db" } } }',
    })
    const plugins = (hamur: Awaited<ReturnType<typeof createContext>>) =>
      hamur.plugins
        .filter(({ src }) => src.includes("/cms/src/runtime/search-"))
        .map(({ src, mode, payload, islands }) => [src.slice(src.lastIndexOf("/") + 1), mode, payload, islands?.files])
    const hamur = await createContext({ rootDir: app.root })
    expect(await hamur.vfs.source("#hamur/cms/search", "server")).toBe(
      [
        'export const collections = ["posts"];',
        "export const maxBytes = 1024;",
        `export const accessFingerprint = "${accessFingerprint(hamur)}";`,
        "export const siteTenants = [];",
        "export const tenancy = false;",
        "",
      ].join("\n"),
    )
    expect(await hamur.vfs.source("#hamur/cms/search-client", "client")).toContain(
      'export default searchLoaders(["posts"]);',
    )
    const client = await hamur.vfs.source("#hamur/content/search-client", "client")
    expect(client).toContain('import cms from "#hamur/cms/search-client";')
    expect(client).toContain('  "posts": false,\n  ...cms,\n')
    expect(await hamur.vfs.source("#hamur/content/search", "server")).toBe('export default {\n  "posts": false,\n};\n')
    expect(plugins(hamur)).toEqual([
      ["search-payload.ts", "server", undefined, undefined],
      ["search-plugin.ts", "client", ["cms"], [join(import.meta.dir, "runtime/search-client.ts")]],
    ])
    await mkdir(join(app.root, ".data"), { recursive: true })
    const site = await createContext({ rootDir: app.root, overrides: { preset: "static" } })
    expect(await site.vfs.source("#hamur/cms/search", "server")).toContain("collections = [];")
    expect(plugins(site)).toEqual([])
    const none = await createContext({ rootDir: (await appOf(Object.values(CALLS))).root })
    expect(await none.vfs.source("#hamur/cms/search-client", "client")).toBe("export default {};\n")
    expect(plugins(none)).toEqual([])
  },
  TIMEOUT,
)

test("dbCollections names the collections of content.config.ts read from rows", async () => {
  const { dbCollections } = await import("./build/search.ts")
  const app = await appOf([], "cms()", {
    "content.config.ts": `export default { collections: {
      blog: { type: "page", source: "blog/**/*.md" },
      posts: { type: "page", store: "db" },
      docs: { type: "page", store: "files" },
    } }`,
  })
  expect([...(await dbCollections(app.root))]).toEqual(["posts"])
})

const STATS = "server/api/stats.ts"
const sqlFile = (text: string) => ({
  [STATS]: "export default async (db: any) => await db.sql" + "`" + text + "`" + "\n",
})
const names = (table: string) =>
  diagnostic(
    {
      code: "HAMUR_E7115",
      message:
        "{file}: SQL names the CMS table {table}; read CMS content with queryCollection, which scopes it to the request's tenant",
    },
    { file: STATS, table },
  )

test(
  "app SQL that names a cms table fails the build with the file and the table",
  async () => {
    const app = await appOf(Object.values(CALLS), "cms()", sqlFile("select count(*) from cms_entries"))
    expect(await failure(createContext({ rootDir: app.root }))).toBe(names("cms_entries"))
    expect(names("cms_entries")).toContain(
      "server/api/stats.ts: SQL names the CMS table cms_entries; read CMS content with queryCollection, which scopes it to the request's tenant",
    )
  },
  TIMEOUT,
)

test(
  "a cms_ table of the app's own is refused too",
  async () => {
    const app = await appOf(Object.values(CALLS), "cms()", sqlFile("insert into cms_entries_archive (id) values (1)"))
    expect(await failure(createContext({ rootDir: app.root }))).toBe(names("cms_entries_archive"))
  },
  TIMEOUT,
)

test(
  "app SQL that names no cms table, or whose table the build cannot read, passes",
  async () => {
    const app = await appOf(Object.values(CALLS), "cms()", {
      ...sqlFile("select cms_id, title from posts join tags on tags.id = posts.id where cms_flag = 1"),
      "server/api/dynamic.ts":
        "export default async (db: any, table: string) => await db.sql" + "`select * from ${table}`" + "\n",
    })
    expect(await failure(createContext({ rootDir: app.root }))).toBe("")
  },
  TIMEOUT,
)

test("appCmsTable skips the files of @hamur/cms itself and tables without the prefix", async () => {
  const { appCmsTable } = await import("./build/sql.ts")
  const at = (path: string, table: string) => ({ path, file: path, line: 1, table })
  const root = "/srv/node_modules/@hamur/cms"
  const found = [
    at(root + "/src/server/entries.ts", "cms_entries"),
    at("/srv/app/server/a.ts", "posts"),
    at("/srv/app/server/b.ts", "CMS_Media"),
    at("/srv/app/server/c.ts", "cms_audit"),
  ]
  expect(await appCmsTable(found, root)).toBe(found[2])
  expect(await appCmsTable([found[0]!, found[1]!], root)).toBeUndefined()
})

const CONTENT_HANDLERS =
  "cmsEntries, cmsEntryRead, cmsEntryCreate, cmsEntryUpdate, cmsEntryDelete, cmsEntryPublish, cmsEntryUnpublish, cmsEntrySchedule, cmsEntryReview, cmsEntryRestore, cmsMediaRead, cmsMediaCreate, cmsMediaComplete, cmsMediaCancel, cmsForm, cmsFormThanks, cmsComment, cmsCommentThanks, cmsEntryOther"

const ADMIN_CONFIG =
  'const title = { type: "object", properties: { title: { type: "string", maxLength: 120 } }, required: ["title"] }\nconst schema = { "~standard": { version: 1, vendor: "test", validate: (value) => ({ value }), jsonSchema: { input: () => title, output: () => title } } }\nexport default { collections: { posts: { type: "page", store: "db", schema }, authors: { type: "data", store: "db" }, blog: { type: "page", source: "blog/**/*.md" } } }'

test(
  "the admin: no route rule of its own, its chunks are served immutable, its answers read the db collections with their JSON Schema and Standard Schema, and the door's plugin adds its policy",
  async () => {
    const app = await appOf(Object.values(CALLS), 'cms({ admin: { path: "/editor" } })', {
      "content.config.ts": ADMIN_CONFIG,
    })
    const { setupAdmin } = await import("./build/admin.ts")
    const hamur = await createContext({ rootDir: app.root })
    expect(hamur.routeRules?.["/editor/**"]).toBeUndefined()
    const source = await hamur.vfs.source("#hamur/cms/admin", "server")
    expect(source).toContain('import { redirect } from "#hamur/auth/guards";')
    expect(source).toContain("export const login = redirect.login;")
    expect(source).toContain('import { accessTokens } from "#hamur/auth/access-tokens";')
    expect(source).toContain("export const takesTokens = accessTokens !== undefined;")
    expect(source).toMatch(/^import contentConfig from ".*content\.config\.ts";$/m)
    expect(source).toContain(
      'export const schemas = Object.fromEntries(["posts","authors"].map((name) => [name, contentConfig.collections[name].schema]).filter(([, schema]) => schema));',
    )
    const config = JSON.parse(source.match(/^export const admin = (.*);$/m)![1]!)
    expect(config).toMatchObject({ path: "/editor", baseURL: "/" })
    expect(config.collections).toEqual([
      {
        name: "posts",
        type: "page",
        schema: { type: "object", properties: { title: { type: "string", maxLength: 120 } }, required: ["title"] },
      },
      { name: "authors", type: "data", schema: {} },
    ])
    expect(source).toContain('export const connection = "default";')
    expect(source).toContain("export const maxRows = 5000;")
    const files = await hamur.vfs.source("#hamur/cms/files", "server")
    expect(files).toContain("export { store };")
    expect(files).toMatch(/^export const markdown = \{.*\};$/m)
    expect(await hamur.vfs.source("#hamur/cms/tenancy", "server")).toContain('export const trailingSlash = "ignore";')
    const door = await Bun.file(join(hamur.options.buildDir, "cms/server/door.ts")).text()
    expect(door).toContain(
      `export { cmsAdmin, cmsAdminApi, cmsAdminPages, cmsMedia, cmsMediaUpload, ${CONTENT_HANDLERS} } from "./admin.ts";`,
    )
    expect(door).toContain('import { adminFrames } from "./admin.ts";')
    expect(door).toContain('plugins: [warnTagIndex, previewHook, installEntries("default"), adminFrames]')
    const handlers = await Bun.file(join(hamur.options.buildDir, "cms/server/admin.ts")).text()
    for (const route of [
      'route: "/editor", method: "GET"',
      'route: "/editor/**:page", method: "GET"',
      'route: "/editor/api/**:path", method: "*"',
    ])
      expect(handlers).toContain(route)
    expect(typeof setupAdmin).toBe("function")
  },
  TIMEOUT,
)

test(
  "the locales are those of the app's own @hamur/i18n when it is in use, before or after cms()",
  async () => {
    const i18n = `i18n({ locales: [{ code: "en", language: "en" }, { code: "fr", language: "fr" }], defaultLocale: "en" })`
    const sourceOf = async (calls: string[], cms: string) => {
      const app = await appOf(calls, cms, { "content.config.ts": ADMIN_CONFIG })
      const config = join(app.root, "hamur.config.ts")
      const text = await Bun.file(config).text()
      const imports = `import i18n from ${JSON.stringify(join(PACKAGES, "i18n/src/index.ts"))}
import { defineModule } from ${JSON.stringify(join(PACKAGES, "hamur/src/kit/index.ts"))}
`
      await Bun.write(config, `${imports}${text}`)
      return (await createContext({ rootDir: app.root })).vfs.source("#hamur/cms/locales", "server")
    }
    const calls = Object.values(CALLS)
    for (const source of [await sourceOf([...calls, i18n], "cms()"), await sourceOf(calls, `cms(), ${i18n}`)]) {
      expect(source).toContain('import { defaultLocale, locales as list, strategy } from "#hamur/i18n/options";')
      expect(source).toMatch(/^import \{ localePath \} from ".*i18n\/src\/server\/index\.ts";$/m)
    }
    expect(await sourceOf(calls, "cms()")).toContain("export const locales = undefined;")
    const own = `defineModule({ meta: { name: "i18n" }, setup() {} })()`
    expect(await sourceOf([...calls, own], "cms()")).toContain("export const locales = undefined;")
  },
  TIMEOUT,
)

const TENANCY = 'cms({ tenancy: { baseDomain: "sites.example.com" } })'
const ACCESS_TOKENS = 'auth({ accessTokens: { user: "server/token-user.ts" } })'
const TOKENS_TABLE = `create table access_tokens (
  id text primary key, user_id text not null, name text not null, token_hash text not null, scopes text not null,
  expires_at text, last_used_at text, created_at text not null
);
`

const beforeBuild = async (app: FakeApp) =>
  failure((await createContext({ rootDir: app.root })).hooks.callHook("build:before"))

test(
  "with cms.tenancy the module adds its tenant source, and the door lists the request step and the handoff",
  async () => {
    const app = await appOf(
      Object.values(CALLS),
      'cms({ tenancy: { baseDomain: "sites.example.com" }, admin: { path: "/edit" } })',
    )
    const hamur = await createContext({ rootDir: app.root })
    expect(servesTenants(hamur)).toBe(true)
    const door = await Bun.file(join(hamur.options.buildDir, "cms/server/door.ts")).text()
    expect(door).toContain('middleware: [cmsStep, { route: "/edit/handoff", handler: handoffStep }]')
    expect(door).not.toContain("previewHook")
    expect(await hamur.vfs.source("#hamur/cms/tenancy", "server")).toContain(
      'export const tenancy = {"baseDomain":"sites.example.com","signup":true,"plan":"free","plans":{"free":"rows"},"isolation":"rows","graceDays":30};',
    )
    expect(await hamur.vfs.source("#hamur/cms/tenancy", "server")).toContain('export const limits = {"free":{}};')
    expect(await hamur.vfs.source("#hamur/cms/tenancy", "server")).toContain("export const login = redirect.login;")
    const plain = await createContext({ rootDir: (await appOf(Object.values(CALLS))).root })
    expect(servesTenants(plain)).toBe(false)
    const plainDoor = await Bun.file(join(plain.options.buildDir, "cms/server/door.ts")).text()
    expect(await plain.vfs.source("#hamur/cms/tenancy", "server")).toContain("export const tenancy = undefined;")
    expect(plainDoor).toContain("middleware: [cmsStep]")
    expect(plainDoor).toContain("plugins: [warnTagIndex, previewHook")
  },
  TIMEOUT,
)

test("admin-dist/manifest.json names the hashed entry and styles, served below /_hamur/cms/admin/ under app.baseURL", async () => {
  const { adminAssets, readAdminManifest } = await import("./build/admin.ts")
  const dir = join(tmpdir(), `cms-admin-dist-${crypto.randomUUID()}`)
  await mkdir(dir, { recursive: true })
  try {
    expect(readAdminManifest(dir)).toBeUndefined()
    await Bun.write(
      join(dir, "manifest.json"),
      JSON.stringify({ script: "main.k3j2.js", live: "live.x9y8.js", styles: ["main.a1b2.css"] }),
    )
    const manifest = readAdminManifest(dir)
    expect(adminAssets("/", manifest)).toEqual({
      script: "/_hamur/cms/admin/main.k3j2.js",
      live: "/_hamur/cms/admin/live.x9y8.js",
      styles: ["/_hamur/cms/admin/main.a1b2.css"],
    })
    expect(adminAssets("/site/", manifest).script).toBe("/site/_hamur/cms/admin/main.k3j2.js")
    expect(adminAssets("/", undefined)).toEqual({ styles: [] })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test(
  "a static build serves no admin, and only a door with the admin re-exports its handlers",
  async () => {
    const app = await appOf(Object.values(CALLS), "cms()", { "content.config.ts": ADMIN_CONFIG })
    const { cmsAdminHandlers, cmsDoor } = await import("./build/door.ts")
    expect(cmsAdminHandlers("./a.ts", "/admin", "./e.ts")).toContain(
      `import { adminApi, adminPage, mediaFile, mediaUpload } from "./a.ts";\nexport { adminFrames } from "./a.ts";\nexport { ${CONTENT_HANDLERS} } from "./e.ts";`,
    )
    const paths = { tagIndex: "./t.ts", install: "./i.ts", steps: "./s.ts", separate: "./d.ts" }
    expect(cmsDoor(paths)).not.toMatch(/cmsAdmin|presence/)
    expect(cmsDoor(paths, undefined, {}, true)).toContain('import { defineServer, presence } from "hamur/server";')
    const fixed = await createContext({ rootDir: app.root, overrides: { preset: "static" } })
    expect(fixed.routeRules?.["/admin/**"]).toBeUndefined()
    expect(await fixed.vfs.source("#hamur/cms/admin", "server")).toContain('export const connection = "default";')
    const door = await Bun.file(join(fixed.options.buildDir, "cms/server/door.ts")).text()
    expect(door).not.toContain("cmsAdmin")
    expect(door).toContain('export { cmsMedia } from "./media.ts";')
    const media = await Bun.file(join(fixed.options.buildDir, "cms/server/media.ts")).text()
    expect(media).toContain('route: "/_hamur/cms/media/:file"')
    expect(media).not.toContain("mediaUpload")
    expect(await fixed.vfs.source("#hamur/cms/media", "server")).toContain("export const isStatic = true;")
  },
  TIMEOUT,
)

test(
  "the routes of /api/_cms/ are the app's, and its OpenAPI document declares the access token they name",
  async () => {
    const app = await appOf(Object.values(CALLS), "cms()", { "content.config.ts": ADMIN_CONFIG })
    const hamur = await createContext({ rootDir: app.root, overrides: { server: { openapi: true } } })
    const routes = handlerRouteRecords(hamur)
      .filter(({ path }) => path.startsWith("/api/_cms/"))
      .map(({ method, path }) => `${method} ${path}`)
    expect(routes.sort()).toEqual([
      "DELETE /api/_cms/:collection/:id",
      "GET /api/_cms/**:path",
      "GET /api/_cms/:collection",
      "GET /api/_cms/:collection/:id",
      "GET /api/_cms/comments/:collection",
      "GET /api/_cms/forms/:form",
      "GET /api/_cms/media",
      "PATCH /api/_cms/:collection/:id",
      "POST /api/_cms/:collection",
      "POST /api/_cms/:collection/:id/publish",
      "POST /api/_cms/:collection/:id/restore",
      "POST /api/_cms/:collection/:id/review",
      "POST /api/_cms/:collection/:id/schedule",
      "POST /api/_cms/:collection/:id/unpublish",
      "POST /api/_cms/comments/:collection",
      "POST /api/_cms/forms/:form",
      "POST /api/_cms/media",
      "POST /api/_cms/media/:id/cancel",
      "POST /api/_cms/media/:id/complete",
    ])
    expect(hamur.options.server.openapi).toMatchObject({
      components: { securitySchemes: { accessToken: { type: "http", scheme: "bearer" } } },
    })
    const plain = await createContext({ rootDir: app.root })
    expect(plain.options.server.openapi).toBeFalsy()
  },
  TIMEOUT,
)

test(
  'cms.admin.deployment "separate" adds the gate and the rebuild hook to a build on a server preset, not to hamur dev; a static build needs it',
  async () => {
    const separate = 'cms({ admin: { deployment: "separate" }, rebuildHook: "https://ci.example.com/hook" })'
    const gate = "plugins: [deploymentGate, warnTagIndex"
    const read = async (cms: string, overrides = {}, dev = false) => {
      const app = await appOf(Object.values(CALLS), cms)
      const hamur = await createContext({ rootDir: app.root, overrides, dev })
      return {
        door: await Bun.file(join(hamur.options.buildDir, "cms/server/door.ts")).text(),
        publish: await hamur.vfs.source("#hamur/cms/publish", "server"),
        isPreviewed: hamur.plugins.some(({ src, mode }) => src.endsWith("/live-preview.ts") && mode === "server"),
        before: await failure(hamur.hooks.callHook("build:before")),
      }
    }
    const admin = await read(separate)
    expect(admin.door).toContain(gate)
    expect(admin.publish).toContain("https://ci.example.com/hook")
    for (const other of [await read("cms()"), await read(separate, {}, true)]) {
      expect(other.door).not.toContain("deploymentGate")
      expect(other.publish).toContain("rebuildHook = undefined")
    }
    const refused =
      '@hamur/cms on the static preset needs cms.admin.deployment "separate" and a server deployment of the same app for the admin'
    expect((await read("cms()", { preset: "static" })).before).toBe(
      diagnostic({ code: "HAMUR_E7126", message: refused }, {}),
    )
    const site = await read(separate, { preset: "static" })
    expect([admin.isPreviewed, site.isPreviewed, (await read("cms()")).isPreviewed]).toEqual([false, false, true])
    expect(site.before).toBe("")
    expect(site.door).not.toContain("deploymentGate")
  },
  TIMEOUT,
)

test(
  "with notifications() in use the module adds cms:entry, whichever is listed first, and sends nothing without it",
  async () => {
    const webhooks = async (calls: string[]) => {
      const hamur = await createContext({ rootDir: (await appOf(calls)).root })
      const config = calls.length > 4 ? await hamur.vfs.source("#hamur/notifications/config", "server") : ""
      return [await hamur.vfs.source("#hamur/cms/webhooks", "server"), config] as const
    }
    const calls = Object.values(CALLS)
    expect((await webhooks(calls))[0]).toBe("export const loadNotify = undefined;\n")
    const [sender, config] = await webhooks([...calls, "notifications()"])
    expect(sender).toMatch(/loadNotify = \(\) => import\(".*notifications\/src\/server\/index\.ts"\)/)
    expect(config).toMatch(/"cms:entry": \(\) => import\(".*server\/notifications\/entry\.ts"\)/)
  },
  TIMEOUT,
)

test(
  "reviews are told by the module's mail with mail() and cms.users, or by a file of the app, and not without either",
  async () => {
    const told = async (calls: string[], cms: string, files: Record<string, string> = {}) => {
      const hamur = await createContext({ rootDir: (await appOf(calls, cms, files)).root })
      const config = await hamur.vfs.source("#hamur/notifications/config", "server")
      return [await hamur.vfs.source("#hamur/cms/reviews", "server"), /"cms:review": .*"(.*)"/.exec(config)?.[1]]
    }
    const users = 'cms({ users: "server/cms-users.ts" })'
    const USERS = { "server/cms-users.ts": "export default async () => [];" }
    const [no, yes] = ["export const tellsReviews = false;\n", "export const tellsReviews = true;\n"]
    const calls = [...Object.values(CALLS), "notifications()"]
    const mail = 'mail({ from: "a@a.test", transport: { type: "outbox" } })'
    expect(await told(calls, users, USERS)).toEqual([no, undefined])
    expect(await told([...calls, mail], "cms()")).toEqual([no, undefined])
    expect(await told([...calls, mail], users, USERS)).toEqual([
      yes,
      expect.stringMatching(/server\/notifications\/review\.ts$/),
    ])
    const own = {
      "server/notifications/cms/review.ts":
        'import { defineNotification } from "@hamur/notifications/server"\nexport default defineNotification({ webhook: () => ({}) })',
    }
    expect(await told(calls, "cms()", own)).toEqual([yes, expect.stringMatching(/notifications\/cms\/review\.ts$/)])
  },
  TIMEOUT,
)

test(
  "the outputs read the page collections with store db, and with seo() in use the module adds its sitemap source",
  async () => {
    const config = [
      'blog: { type: "page", source: "blog/**/*.md" }',
      'posts: { type: "page", store: "db" }',
      'docs: { type: "page", store: "db", source: "docs/**/*.md" }',
      'notes: { type: "data", store: "db" }',
    ]
    const app = await appOf([...Object.values(CALLS), "seo()"], "cms()", {
      "content.config.ts": `export default { collections: { ${config.join(", ")} } }`,
    })
    const hamur = await createContext({ rootDir: app.root })
    expect(await hamur.vfs.source("#hamur/cms/outputs", "server")).toContain('export const pages = ["posts","docs"];\n')
    for (let file = 0; file < 40; file++) await app.write(`public/img/${file}.txt`, "")
    const outputs = await hamur.vfs.source("#hamur/cms/outputs", "server")
    expect(outputs).toContain('"/img/0.txt","/img/1.txt"')
    expect(outputs).not.toContain("/img/**")
    expect(sitemapSourcesOf(hamur)).toEqual([join(import.meta.dir, "server/sitemap.ts")])
    const plain = await createContext({ rootDir: (await appOf(Object.values(CALLS))).root })
    expect(sitemapSourcesOf(plain)).toEqual([])
    const site = await createContext({ rootDir: app.root, overrides: { preset: "static" } })
    expect(sitemapSourcesOf(site)).toEqual([])
  },
  TIMEOUT,
)

test(
  "an app whose only tenants come from the CMS's source needs tenant_id on access_tokens",
  async () => {
    const calls = [CALLS.content!, CALLS.db!, ACCESS_TOKENS, CALLS.blob!]
    const files = {
      "server/token-user.ts": "export default async (id: string) => ({ id })\n",
      "server/db/migrations/0001_access_tokens.sql": TOKENS_TABLE,
    }
    expect(await beforeBuild(await appOf(calls, TENANCY, files))).toBe(
      diagnostic(
        {
          code: "HAMUR_E5136",
          message: '@hamur/auth: table "access_tokens" has no column "tenant_id"; an app with tenants needs it',
        },
        {},
      ),
    )
    const withColumn = TOKENS_TABLE.replace("created_at text not null", "created_at text not null, tenant_id text")
    expect(
      await beforeBuild(
        await appOf(calls, TENANCY, { ...files, "server/db/migrations/0001_access_tokens.sql": withColumn }),
      ),
    ).toBe("")
    expect(await beforeBuild(await appOf(calls, "cms()", files))).toBe("")
  },
  TIMEOUT,
)

/** A Standard Schema whose props must hold `type`. */
const PROPS = `export const propsSchema = { "~standard": { version: 1, vendor: "test",
  validate: (value) => (typeof value.type === "string" ? { value } : { issues: [{ message: "Expected a string", path: ["type"] }] }),
  jsonSchema: { input: () => ({ type: "object", properties: { type: { type: "string" } } }), output: () => ({}) } } }\n`

test(
  "#hamur/cms/blocks has each component of components/content/ that exports a propsSchema, in it or in its .props.ts",
  async () => {
    const app = await appOf(Object.values(CALLS), "cms()", {
      "app/components/content/Callout.ts": `${PROPS}export default () => ""\n`,
      "app/components/content/my-card.ts": 'export default () => ""\n',
      "app/components/content/my-card.props.ts": PROPS,
      "app/components/content/Note.ts": 'export default () => ""\n',
    })
    const hamur = await createContext({ rootDir: app.root })
    const source = await hamur.vfs.source("#hamur/cms/blocks", "server")
    const schema = { type: "object", properties: { type: { type: "string" } } }
    expect(source).toContain(
      `export const blocks = ${JSON.stringify([
        { name: "callout", schema, props: ["type"] },
        { name: "my-card", schema, props: ["type"] },
      ])};`,
    )
    expect(source).toMatch(/import \{ propsSchema as schema0 \} from ".*Callout\.ts";/)
    expect(source).toMatch(/import \{ propsSchema as schema1 \} from ".*my-card\.props\.ts";/)
    expect(source).toContain('export const schemas = {"callout": schema0, "my-card": schema1};')
    expect(source).toMatch(/export const blocksFingerprint = "[0-9a-f]{64}";/)
  },
  TIMEOUT,
)

test(
  "the app's policies are the module's, with its facts; the app's cms.cedar replaces the shipped one",
  async () => {
    const app = await appOf(Object.values(CALLS))
    const shipped = (await createContext({ rootDir: app.root })).authz!
    expect(shipped.files.map(({ path }) => path)).toEqual(["cms.cedar", "cms.cedarschema"])
    expect(shipped.entities).toBeUndefined()
    expect(shipped.modules).toEqual([
      { namespace: "Cms", module: "@hamur/cms", file: join(import.meta.dir, "server/policies/entities.ts") },
    ])
    expect([...new Set(shipped.policies.map(({ id }) => id))]).toContain("cms-contributors-own-drafts")
    await app.write(
      "server/policies/cms.cedar",
      '@id("mine") permit (principal, action == Cms::Action::"read", resource);',
    )
    const own = (await createContext({ rootDir: app.root })).authz!
    expect(own.policies.map(({ id }) => id)).toEqual(["mine"])
    expect(own.files[0]!.shown).toBe("server/policies/cms.cedar")
  },
  TIMEOUT,
)

test(
  "a propsSchema that is no Standard Schema fails with the file",
  async () => {
    const app = await appOf(Object.values(CALLS), "cms()", {
      "app/components/content/Callout.ts": 'export const propsSchema = {}\nexport default () => ""\n',
    })
    const hamur = await createContext({ rootDir: app.root })
    expect(await failure(hamur.vfs.source("#hamur/cms/blocks", "server") as Promise<unknown>)).toContain(
      `propsSchema of ${join(app.root, "app/components/content/Callout.ts")} must be a Standard Schema`,
    )
  },
  TIMEOUT,
)

test(
  "a static build compiles an app's CMS policies as its server build does, a policy beside the shipped ones and the file hamur cms init writes",
  async () => {
    const read = (path: string) => Bun.file(join(import.meta.dir, path)).text()
    const sample = await read("../../../apps/web/samples/cms/server/policies/posts.cedar")
    const cedar = await read("server/policies/cms.cedar")
    const cases: Array<Record<string, string>> = [
      { "server/policies/posts.cedar": sample },
      { "server/policies/cms.cedar": cedar },
    ]
    for (const files of cases) {
      const app = await appOf(Object.values(CALLS), "cms()", files)
      const [fixed, server] = [
        await createContext({ rootDir: app.root, overrides: { preset: "static" } }),
        await createContext({ rootDir: app.root }),
      ]
      expect(fixed.authz!.policies.map(({ id }) => id)).toEqual(server.authz!.policies.map(({ id }) => id))
      expect(fixed.authz!.modules.map(({ file }) => file)).toEqual([
        join(import.meta.dir, "server/policies/entities.ts"),
      ])
      for (const module of ["#hamur/cms/publish", "#hamur/cms/files"])
        expect(await fixed.vfs.source(module, "server")).toContain("export")
    }
  },
  TIMEOUT,
)

test(
  "an app with its own User, schema and entities.ts builds with cms(); what it writes in the module's namespace names @hamur/cms",
  async () => {
    const own = {
      "server/policies/reports.cedarschema":
        "entity User { plan: String };\nentity Report { plan: String };\naction readReport appliesTo { principal: [User], resource: [Report] };\n",
      "server/policies/reports.cedar":
        '@id("reports") permit (principal, action == Action::"readReport", resource) when { principal.plan == resource.plan };\n@id("not-hr") forbid (principal, action, resource is Cms::Entry) when { ["hr"].contains(resource.collection) };\n',
      "server/policies/entities.ts":
        'import { defineEntities } from "hamur/server"\nexport default defineEntities({ principal: () => null, sources: { User: () => [], Report: () => [] } })\n',
    }
    const app = await appOf(Object.values(CALLS), "cms()", own)
    const authz = (await createContext({ rootDir: app.root })).authz!
    expect(authz.entities).toBe(join(app.root, "server/policies/entities.ts"))
    expect(authz.modules.map(({ namespace }) => namespace)).toEqual(["Cms"])
    expect(authz.policies.map(({ id }) => id)).toContain("not-hr")
    await app.write("server/policies/more.cedarschema", "namespace Cms { entity Page; }\n")
    expect(await failure(createContext({ rootDir: app.root }))).toContain("@hamur/cms")
  },
  TIMEOUT,
)

test(
  "a policy that cannot be a list's condition fails the build for Cms::readDrafts alone",
  async () => {
    const rule = (action: string) =>
      `@id("like") forbid (principal, action == Cms::Action::"${action}", resource) when { resource has author && resource.author.role == "author" };\n`
    const app = await appOf(Object.values(CALLS), "cms()", { "server/policies/like.cedar": rule("update") })
    expect((await createContext({ rootDir: app.root })).authz!.policies.map(({ id }) => id)).toContain("like")
    await app.write("server/policies/like.cedar", rule("readDrafts"))
    const message = await failure(createContext({ rootDir: app.root }))
    expect(message).toContain("server/policies/like.cedar")
    expect(message).toContain("Cms::readDrafts")
  },
  TIMEOUT,
)

test(
  "cms.users is a file the admin imports at the first question; a missing one fails the build",
  async () => {
    const users = 'export default (ids) => ids.map((id) => ({ id, email: "a@a.test", emailVerified: true }))\n'
    const app = await appOf(Object.values(CALLS), 'cms({ users: "server/cms-users.ts" })', {
      "server/cms-users.ts": users,
    })
    const source = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/cms/admin", "server")
    expect(source).toMatch(/^export const loadUsers = \(\) => import\(".*server\/cms-users\.ts"\);$/m)
    await rm(join(app.root, "server/cms-users.ts"))
    expect(await failure(createContext({ rootDir: app.root }))).toContain(
      'HAMUR_E7125 Cannot find cms.users "server/cms-users.ts"',
    )
  },
  TIMEOUT,
)

test(
  "the admin mails its invites through the app's own @hamur/mail when it is in use",
  async () => {
    const own = 'mail({ from: "a@a.test", transport: { type: "outbox" } })'
    const app = await appOf([...Object.values(CALLS), own])
    const source = await (await createContext({ rootDir: app.root })).vfs.source("#hamur/cms/admin", "server")
    expect(source).toMatch(/^export const loadMail = \(\) => import\(".*mail\/src\/server\/index\.ts"\);$/m)
    const plain = await createContext({ rootDir: (await appOf(Object.values(CALLS))).root })
    const without = await plain.vfs.source("#hamur/cms/admin", "server")
    expect(without).toContain("export const loadMail = undefined;")
    expect(without).toContain("export const loadUsers = undefined;")
  },
  TIMEOUT,
)

const IMAGE = 'image({ sources: { blob: { prefix: "/blob/" } } })'
const LIBRARY = 'export const stores = [{ prefix: "/_hamur/cms/media/", store: () => s0 }];'

test(
  "with @hamur/image on either side in `use`, its endpoint reads the media library, and the app's own blobs stay under its prefix",
  async () => {
    for (const [before, after, own] of [
      [[...Object.values(CALLS), IMAGE], "cms()", true],
      [Object.values(CALLS), `cms({ plans: { free: { mediaBytes: 5 }, big: {} } }), ${IMAGE}`, true],
      [[...Object.values(CALLS), "image()"], "cms()", false],
    ] as const) {
      const hamur = await createContext({ rootDir: (await appOf([...before], after)).root })
      const endpoint = await hamur.vfs.source("#hamur/image/endpoint", "server")
      expect(endpoint).toMatch(/^import s0 from ".*\/image-store\.ts";$/m)
      expect(endpoint).toContain(LIBRARY)
      if (own) expect(endpoint).toMatch(/^export \{ useBlob \} from ".*blob\/src\/server\/index\.ts";$/m)
      else expect(endpoint).toContain("export const useBlob = undefined;")
      const media = await hamur.vfs.source("#hamur/cms/media", "server")
      expect(media).toContain('import endpoint from "#hamur/image/endpoint";')
      expect(media).toContain("export const isStatic = false;")
      expect(await hamur.vfs.source("#hamur/cms/tenancy", "server")).toContain(
        `export const limits = ${after === "cms()" ? '{"free":{}}' : '{"free":{"mediaBytes":5},"big":{}}'};`,
      )
    }
    const alone = await createContext({ rootDir: (await appOf(Object.values(CALLS))).root })
    expect(await alone.vfs.source("#hamur/cms/media", "server")).toContain("export const images = undefined;")
  },
  TIMEOUT,
)

test(
  "on a preset that transforms at build the pictures of the library keep their own URL",
  async () => {
    const app = await appOf([...Object.values(CALLS), "image()"])
    const node = await createContext({ rootDir: app.root, overrides: { preset: "node" } })
    expect(await node.vfs.source("#hamur/image/options", "server")).toContain(
      '"blobUntransformed":{"prefixes":["/_hamur/cms/media/"],"providers":["hamur"]}',
    )
    const bun = await createContext({ rootDir: app.root, overrides: { preset: "bun" } })
    expect(await bun.vfs.source("#hamur/image/options", "server")).not.toContain("blobUntransformed")
  },
  TIMEOUT,
)

test(
  "a build that runs on Bun reads Markdown in the admin, any other does not",
  async () => {
    const app = await appOf(Object.values(CALLS))
    const read = async (preset: string) =>
      (await createContext({ rootDir: app.root, overrides: { preset } })).vfs.source("#hamur/cms/admin", "server")
    expect(await read("bun")).toMatch(/^export const markdown = \{ syntax: .*admin\/markdown\.ts"\) \};$/m)
    expect(await read("node")).toContain("export const markdown = undefined;")
  },
  TIMEOUT,
)

test(
  "two image blob stores whose prefixes overlap are refused, and so is a path or a prefix of another form",
  async () => {
    const add = (args: string) => `defineModule({ meta: { name: "own" }, setup: () => addImageBlobStore(${args}) })()`
    const refusal = async (image: string, own: string) =>
      failure(createContext({ rootDir: (await appOf([...Object.values(CALLS), image], `cms(), ${own}`)).root }))
    expect(await refusal("image()", add('"/own/store.ts", "/_hamur/cms/"'))).toContain(
      'image: "/_hamur/cms/media/" of @hamur/cms and "/_hamur/cms/" of /own/store.ts overlap; give each blob store its own prefix',
    )
    expect(await refusal(IMAGE, add('"/own/store.ts", "/blob/own/"'))).toContain(
      'image: "/blob/own/" of /own/store.ts and "/blob/" of image.sources.blob.prefix overlap; give each blob store its own prefix',
    )
    expect(await refusal("image()", add('"store.ts", "/own/"'))).toContain(
      'addImageBlobStore takes an absolute .ts, .js or .mjs path (got "store.ts")',
    )
    expect(await refusal("image()", add('"/own/store.ts", "own"'))).toContain(
      'addImageBlobStore takes a prefix that starts and ends with "/" and is not below "/_http/" or "/_https/" (got "own")',
    )
  },
  TIMEOUT,
)

test(
  "a collection of rows named media is refused, since its API is the media library's",
  async () => {
    const collections = (store: string) => ({
      "content.config.ts": `export default { collections: { media: { type: "data", ${store} } } }`,
    })
    const rows = await appOf(Object.values(CALLS), "cms()", collections('store: "db"'))
    expect(await failure(createContext({ rootDir: rows.root }))).toContain(
      'collection "media" has store: "db", but /api/_cms/media is the media library; give it another name',
    )
    const files = await appOf(Object.values(CALLS), "cms()", collections('source: "media/**/*.json"'))
    expect(await failure(createContext({ rootDir: files.root }))).toBe("")
  },
  TIMEOUT,
)

const extension = (name: string) =>
  `import { defineCmsExtension } from ${JSON.stringify(join(PACKAGES, "cms/src/client/index.ts"))}\nexport default defineCmsExtension({ name: "${name}" })\n`

test(
  "the admin's config holds the extensions of the app, then those a module adds, and the themes; without any it has no such key",
  async () => {
    const own = `defineModule({ meta: { name: "shop" }, setup: (_, hamur) => hamur.hooks.hook("cms:extensions", (files) => void files.push(hamur.options.rootDir + "/shop.ts")) })()`
    const app = await appOf(
      [...Object.values(CALLS), own],
      'cms({ extensions: ["./cms/color.ts"], themes: ["paper", "ink"] })',
      { "cms/color.ts": extension("color"), "shop.ts": extension("shop") },
    )
    const hamur = await createContext({ rootDir: app.root })
    const source = await hamur.vfs.source("#hamur/cms/admin", "server")
    const empty = '"fields":[],"pages":[],"panels":[]'
    expect(source).toContain(`"extensions":{"list":[{"name":"color",${empty}},{"name":"shop",${empty}}]}`)
    expect(source).toContain('"themes":["paper","ink"]')
    expect(await hamur.vfs.source("#hamur/cms/tenancy", "server")).toContain('export const themes = ["paper","ink"];')
    const plain = await createContext({ rootDir: (await appOf(Object.values(CALLS))).root })
    const without = await plain.vfs.source("#hamur/cms/admin", "server")
    expect(without).not.toContain('"extensions"')
    expect(without).not.toContain('"themes"')
  },
  TIMEOUT,
)

test(
  "a file of cms.extensions that is no extension fails the build word for word",
  async () => {
    const app = await appOf(Object.values(CALLS), 'cms({ extensions: ["./x.ts"] })', { "x.ts": "export const x = 1\n" })
    expect(await failure(createContext({ rootDir: app.root }))).toContain(
      'cms.extensions[0] "./x.ts" does not default-export defineCmsExtension(…)',
    )
  },
  TIMEOUT,
)

test(
  "hamur dev bundles the extensions again after any change once a bundle failed, and restarts for a file a definition imports",
  async () => {
    const client = JSON.stringify(join(PACKAGES, "cms/src/client/index.ts"))
    const app = await appOf(Object.values(CALLS), 'cms({ extensions: ["./cms/shop.ts"] })', {
      "cms/shop.ts": `import { defineCmsExtension } from ${client}
import { pages } from "./pages"
export default defineCmsExtension({ name: "shop", pages })\n`,
      "cms/pages.ts": `export const pages = [{ path: "acme-stock", title: "Stock", element: () => import("./stock.ts") }]\n`,
      "cms/stock.ts": "export default class {\n",
    })
    const hamur = await createContext({ rootDir: app.root, dev: true })
    const { handler } = kitState(hamur).devHandlers.find(({ route }) => route.endsWith("/extensions/dev.js"))!
    const script = async () => (await handler(new Request("http://a.test/_hamur/cms/extensions/dev.js")))!.text()
    const change = async (name: string) => {
      const one: DevChange = {
        type: "change",
        file: join(app.root, name),
        relative: name,
        reload: false,
        rebuildServer: false,
        dependents: [],
      }
      await hamur.hooks.callHook("dev:change", one)
      return one.reload
    }
    expect(await script()).toContain("could not be bundled")
    await Bun.write(join(app.root, "cms/stock.ts"), 'export default class { text = "in stock" }\n')
    expect(await change("cms/stock.ts")).toBe(true)
    expect(await script()).toContain("in stock")
    expect(await change("app/pages/index.ts")).toBe(false)
    expect(await change("cms/stock.ts")).toBe(true)
    expect(kitState(hamur).restartRequested).toBeUndefined()
    await change("cms/pages.ts")
    expect(kitState(hamur).restartRequested).toBe(true)
  },
  TIMEOUT,
)
