import { afterEach, expect, test } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import { diagnostic } from "hamur/kit"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, type FakeApp } from "../../../tests/utils/app.ts"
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
  const imports = ["content", "db", "auth", "blob", "cms"]
    .map((name) => `import ${name} from ${JSON.stringify(join(PACKAGES, name, "src/index.ts"))}`)
    .join("\n")
  const config = `${imports}
import { defineConfig } from ${JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts"))}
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
  await symlink(join(PACKAGES, "adapter-html"), join(app.root, "node_modules/@hamur/adapter-html"))
  return app
}

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => "",
    (error: Error) => error.message,
  )

const dirsOf = async (app: FakeApp) => {
  const hamur = await createContext({ rootDir: app.root })
  const dirs: Array<{ connection: string; dir: string }> = []
  await hamur.hooks.callHook("db:migrations:dirs", dirs)
  return dirs
}

test("the module is named cms", () => {
  expect(module.meta).toEqual({ name: "cms" })
})

test(
  "its migrations join the folders of db for the connection, by the connection's dialect",
  async () => {
    const app = await appOf(Object.values(CALLS))
    expect(await dirsOf(app)).toEqual([{ connection: "default", dir: join(MIGRATIONS_DIR, "sqlite") }])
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
    expect(await dirsOf(app)).toEqual([{ connection: "cms", dir: join(MIGRATIONS_DIR, dialect) }])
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
