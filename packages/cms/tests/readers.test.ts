import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { Database } from "bun:sqlite"
import { mkdir, symlink } from "node:fs/promises"
import { dirname, join } from "node:path"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, serveOutput, type FakeApp, type ServedOutput } from "../../../tests/utils/app.ts"
import { migrate, openedDatabases, readMigrations, runDbCommand } from "../../db/src/cli.ts"

const PACKAGES = join(import.meta.dir, "../..")
const TIMEOUT = 240_000
const BASE_ORIGIN = "https://base.test"
const NOW = "2026-12-18T00:00:00.000Z"

type Isolation = "rows" | "database"
/** The site that is asked, by where its rows are: the base site in the shared database, or one with a database of its own. */
const SITES = {
  rows: { id: "base", host: "base.test", title: "who may read a collection, on every way out of the CMS" },
  database: { id: "own", host: "own.test", title: "the same, on a site with a database of its own" },
}
const siteFile = (database: string) => join(dirname(database), "tenants", `${SITES.database.id}.sqlite`)

type Read = "everyone" | "signedIn" | "policy"
interface Collection {
  name: string
  read: Read
  /** Made in the admin, so `content.config.ts` does not have it. */
  made?: true
  /** Its entries are files, with the rows of the CMS over them. */
  files?: true
}

const COLLECTIONS: Collection[] = [
  { name: "news", read: "everyone" },
  { name: "guides", read: "signedIn" },
  { name: "board", read: "policy" },
  { name: "manual", read: "signedIn", files: true },
  { name: "events", read: "signedIn", made: true },
  { name: "notices", read: "policy", made: true },
  { name: "forms", read: "policy", made: true },
  { name: "comments", read: "policy", made: true },
]
const isOfApp = ({ made }: Collection) => !made
const isStored = ({ files }: Collection) => !files

const titleOf = (name: string) => `Title-${name}`
const wordsOf = (name: string) => `Words-${name}`
const keyOf = (name: string) => `${name}-key`
/** The text of an approved comment on the entry. */
const remarkOf = (name: string) => `Remark-${name}`

/** mel is a member of the site, nora has an account and is none. "token" is an access token of mel, sent without a session. */
const READERS = ["mel", "visitor", "nora", "token"] as const
type Reader = (typeof READERS)[number]

const mayRead = (read: Read, reader: Reader) =>
  read === "everyone" || (read === "signedIn" ? reader !== "visitor" : reader === "mel" || reader === "token")

interface Ask {
  path: string
  method?: string
  json?: unknown
  html?: true
}

/**
 * A way out of the entries. Each item that adds a route or a public output adds its row here, and nothing else: the suite asks it as every
 * reader for a collection of every kind, twice, and fails on an answer that holds the id, the title, the path or the words of an entry its
 * reader may not read.
 */
interface Outlet {
  /** The route as the build lists it, or what the app or the public output is. */
  route: string
  ask(name: string): Ask
  /** The collections it is asked for. Default all. */
  of?(collection: Collection): boolean
  /** "everyone" is one answer for every visitor, which no closed collection is in. Default the one who asks. */
  as?: "everyone"
  /** It reads the access token, and not only the session. */
  takesToken?: true
  /** What an answer with the entry holds. Default its title. */
  shows?(name: string): string
  /** What an answer to a reader who may not read the entry says. */
  refused?(name: string): string
  /** The status of such an answer. Default 200. */
  refusedWith?(collection: Collection, reader: Reader): number
}

const entryPath = (name: string) => `/${name}/${keyOf(name)}`

/** The answer of `useComments` for an entry its reader may not read: no comment, no count and no form. */
const NO_COMMENTS = '{"count":0,"items":[]}'

const NO_ENTRIES_LISTED = () => "[]"

/** The answer for one entry, the same as for an id that no entry has. */
const NO_ENTRY = (name: string) =>
  `no entry ${JSON.stringify(keyOf(name))} in collection ${JSON.stringify(name)} on this site`

/** A page of the app sends a reader without a session to the login and is a 404 for another; a collection made in the admin has no page. */
const NO_PAGE = (collection: Collection, reader: Reader) =>
  isOfApp(collection) && (reader === "visitor" || reader === "token") ? 302 : 404

const OUTLETS: Outlet[] = [
  ...COLLECTIONS.filter(isOfApp).map((collection): Outlet => ({
    route: `GET /api/_content/${collection.name}`,
    ask: (name) => ({ path: `/api/_content/${name}` }),
    of: ({ name }) => name === collection.name,
    refused: NO_ENTRIES_LISTED,
  })),
  {
    route: "GET /api/_cms/:collection",
    ask: (name) => ({ path: `/api/_cms/${name}` }),
    of: isStored,
    takesToken: true,
    refused: NO_ENTRIES_LISTED,
  },
  {
    route: "GET /api/_cms/:collection/:id",
    ask: (name) => ({ path: `/api/_cms/${name}/${keyOf(name)}` }),
    of: isStored,
    takesToken: true,
    refused: NO_ENTRY,
    refusedWith: () => 404,
  },
  {
    route: "GET /api/_cms/forms/:form",
    ask: (name) => ({ path: `/api/_cms/${name}/${keyOf(name)}` }),
    of: ({ name }) => name === "forms",
    takesToken: true,
    refused: NO_ENTRY,
    refusedWith: () => 404,
  },
  {
    route: "GET /api/_cms/comments/:collection",
    ask: (name) => ({ path: `/api/_cms/${name}/${keyOf(name)}` }),
    of: ({ name }) => name === "comments",
    takesToken: true,
    refused: NO_ENTRY,
    refusedWith: () => 404,
  },
  {
    route: "POST /_hamur/content/query",
    ask: (name) => ({ path: "/_hamur/content/query", method: "POST", json: { collection: name, query: {} } }),
    of: isOfApp,
    refused: NO_ENTRIES_LISTED,
  },
  {
    route: "POST /api/graphql",
    ask: (name) => ({ path: "/api/graphql", method: "POST", json: { query: `{ ${name} { title } }` } }),
    of: isOfApp,
    refused: NO_ENTRIES_LISTED,
  },
  {
    route: "queryCollection in a handler",
    ask: (name) => ({ path: `/test/query/${name}` }),
    refused: NO_ENTRIES_LISTED,
  },
  {
    route: "queryCollection in a handler with cache",
    ask: (name) => ({ path: `/test/cached/${name}` }),
    refused: NO_ENTRIES_LISTED,
  },
  {
    route: "queryCollection below a route rule with swr",
    ask: (name) => ({ path: `/test/swr/${name}` }),
    refused: NO_ENTRIES_LISTED,
  },
  {
    route: "a page with swr, and its payload",
    ask: (name) => ({ path: entryPath(name), html: true }),
    of: isOfApp,
    shows: wordsOf,
    refusedWith: NO_PAGE,
  },
  {
    route: "useComments in a handler",
    ask: (name) => ({ path: `/test/comments/${name}` }),
    of: isStored,
    shows: remarkOf,
    refused: () => NO_COMMENTS,
  },
  {
    route: "useComments in a handler with cache",
    ask: (name) => ({ path: `/test/cached-comments/${name}` }),
    of: isStored,
    shows: remarkOf,
    refused: () => NO_COMMENTS,
  },
  {
    route: "CmsComments on a page with swr",
    ask: (name) => ({ path: entryPath(name), html: true }),
    of: (collection) => isOfApp(collection) && isStored(collection),
    shows: remarkOf,
    refusedWith: NO_PAGE,
  },
  {
    route: "the redirect of an old path",
    ask: (name) => ({ path: `/${name}/old-address` }),
    of: isStored,
    shows: entryPath,
    refusedWith: NO_PAGE,
  },
  {
    route: "the Markdown of a page",
    ask: (name) => ({ path: `${entryPath(name)}.md` }),
    of: isOfApp,
    as: "everyone",
    shows: wordsOf,
    refusedWith: NO_PAGE,
  },
  { route: "/sitemap.xml", ask: () => ({ path: "/sitemap.xml" }), as: "everyone", shows: entryPath },
  { route: "/llms.txt", ask: () => ({ path: "/llms.txt" }), of: isOfApp, as: "everyone" },
  { route: "/llms-full.txt", ask: () => ({ path: "/llms-full.txt" }), of: isOfApp, as: "everyone", shows: wordsOf },
  { route: "a feed", ask: () => ({ path: "/feed.xml" }), of: isStored, as: "everyone" },
  { route: "useMenu in a handler with cache", ask: () => ({ path: "/test/menu/all" }), of: isStored, as: "everyone" },
]

/** The routes that answer no entry a visitor could not read, each with the reason. */
const NO_ENTRIES: Record<string, string> = {
  "GET /api/_content/:collection": "the 404 of a name that is no exposed collection",
  "GET /api/_cms/**:path": "the 404 of a path that is no entry",
  "POST /api/_cms/:collection": "a write, which the policies allow a member",
  "PATCH /api/_cms/:collection/:id": "a write, which the policies allow a member",
  "DELETE /api/_cms/:collection/:id": "a write, which the policies allow a member",
  "POST /api/_cms/:collection/:id/publish": "a write, which the policies allow a member",
  "POST /api/_cms/:collection/:id/unpublish": "a write, which the policies allow a member",
  "POST /api/_cms/:collection/:id/schedule": "a write, which the policies allow a member",
  "POST /api/_cms/:collection/:id/review": "a write, which the policies allow a member",
  "POST /api/_cms/:collection/:id/restore": "a write, which the policies allow a member",
  "POST /api/_cms/forms/:form": "a message of a visitor, which no answer of the site shows again",
  "POST /api/_cms/comments/:collection": "a comment of a visitor, which the test of the posts asks for",
  "GET /api/_cms/media": "files of the media library, which are open by their address",
  "POST /api/_cms/media": "an upload of a member",
  "POST /api/_cms/media/:id/complete": "an upload of a member",
  "POST /api/_cms/media/:id/cancel": "an upload of a member",
  "GET /_hamur/cms/media/:file": "a file of the media library, which is open by its address",
  "PUT /_hamur/cms/media/:file": "the bytes of an upload",
}

/** The reads of `cms_entries` that take no grant of their caller, and those as the app itself, by file: how many, and the reason they need none. */
const UNGRANTED: Record<string, [count: number, reason: string]> = {
  "server/admin/entries.ts": [5, "the admin, whose policies decide"],
  "server/admin/setup.ts": [2, "counts whether the site is empty"],
  "server/admin/translations.ts": [3, "the admin, whose policies decide"],
  "server/app-files.ts": [1, "the file entries, for the admin and the writes"],
  "server/collections.ts": [4, "counts the entries of a collection"],
  "server/draft-entries.ts": [2, "the drafts, for the admin, whose policies decide"],
  "server/drafts.ts": [3, "the drafts the policies let the user read, and whether they hide any from an export"],
  "server/entries.ts": [3, "the versions and the dates of rows, and the merged rows that a granted query reads"],
  "server/entry-at.ts": [1, "whether an entry answers at a path, so no redirect hides it"],
  "server/facts.ts": [1, "the author and the status the policies ask for"],
  "server/left-out.ts": [1, "the version of an entry an output left out, for the log"],
  "server/locales.ts": [3, "the conditions of a write to a group of translations"],
  "server/media-usage.ts": [3, "where a file is used, which the admin shows"],
  "server/mixed-files.ts": [2, "the row over a file entry, for the paths of a write and a redirect"],
  "server/mixed.ts": [1, "counts the rows of a mixed collection"],
  "server/outputs.ts": [1, "the rows of a feed, by the grants of its collections"],
  "server/publish.ts": [27, "the writes and their announcements"],
  "server/purge.ts": [1, "the names of the collections of a site that is deleted"],
  "server/recount.ts": [1, "counts the entries of a site"],
  "server/redirects.ts": [2, "the redirects of a write, and the admin's list of them"],
  "server/request.ts": [1, "the path a redirect leads to, after mayRead"],
  "server/site-search.ts": [1, "the files of a search index, which a closed collection has none of"],
  "server/typing.ts": [6, "the conditions of the writes of a shared document, whose routes ask who may save the entry"],
  "server/usage.ts": [1, "counts the entries of a site"],
}

/** A read of `cms_entries` whose condition names no grant in its line, or one as the app itself. */
const UNGRANTED_READ = /\b(?:from|join)\s+cms_entries\b(?![^\n]*entryGates\(grant\b)|\bappGrant\(|\basApp\b|, "app"\)/gi

/** The names `outputs.ts` gives what it answers, with the rows of OUTLETS that ask for each. */
const OUTPUTS: Record<string, string[]> = {
  "`the site's ${file.slice(1)}`": ["/llms.txt", "/llms-full.txt"],
  "`the Markdown of ${page.path}`": ["the Markdown of a page"],
  '"a feed"': ["a feed"],
}

const lines = (...parts: string[]) => parts.join("\n") + "\n"

const CONTENT_CONFIG = lines(
  'const title = { type: "object", properties: { title: { type: "string" } }, required: ["title"] }',
  "const schema = {",
  '  "~standard": {',
  "    version: 1,",
  '    vendor: "test",',
  "    validate: (value) => ({ value }),",
  "    jsonSchema: { input: () => title, output: () => title },",
  "  },",
  "}",
  "export default { collections: {",
  ...COLLECTIONS.filter(isOfApp).map(
    ({ name, read, files }) =>
      `  ${name}: { type: "page", store: "db", schema, read: "${read}"${files ? `, source: { include: "**/*.md", cwd: "${name}", prefix: "/${name}" }` : ""} },`,
  ),
  "} }",
)

const pageOf = (name: string) =>
  lines(
    'import { read, useData } from "@hamur/adapter-html"',
    'import { commentsOfPage } from "#server"',
    'import { CmsComments } from "@hamur/cms/html"',
    'import { ContentRenderer, useContentPage } from "@hamur/content/html"',
    `export const reads = { comments: read(commentsOfPage, { name: "${name}" }) }`,
    "export default function Page() {",
    `  const page = useContentPage("${name}")`,
    '  return "<main>" + (page ? ContentRenderer({ value: page }) : "") + CmsComments(useData(reads)) + "</main>"',
    "}",
  )

const FILES: Record<string, string> = {
  "app/pages/index.ts": 'export default () => "home"',
  ...Object.fromEntries(
    COLLECTIONS.filter(isOfApp).map(({ name }) => [`app/pages/${name}/[...slug].ts`, pageOf(name)]),
  ),
  ...Object.fromEntries(
    COLLECTIONS.filter(({ files }) => files).map(({ name }) => [
      `content/${name}/${keyOf(name)}.md`,
      lines("---", `title: ${titleOf(name)}`, "---", "", wordsOf(name)),
    ]),
  ),
  "content.config.ts": CONTENT_CONFIG,
  "server/index.ts": lines(
    'import { defineServer } from "hamur/server"',
    'export { cached, cachedComments, comments, commentsOfPage, login, menu, query, swr, token } from "./routes.ts"',
    "export default defineServer({})",
  ),
  "server/routes.ts": lines(
    'import { createAccessToken, setUserSession } from "@hamur/auth/server"',
    'import { useComments, useMenu } from "@hamur/cms/server"',
    'import { queryCollection } from "@hamur/content/server"',
    'import { defineHandler } from "hamur/server"',
    "const read = (event) => queryCollection(event, event.url.pathname.split('/').at(-1)).all()",
    'export const query = defineHandler({ route: "/test/query/:name", method: "GET", handler: (_, { event }) => read(event) })',
    'export const cached = defineHandler({ route: "/test/cached/:name", method: "GET", cache: { maxAge: 60 }, handler: (_, { event }) => read(event) })',
    'export const swr = defineHandler({ route: "/test/swr/:name", method: "GET", handler: (_, { event }) => read(event) })',
    "const commentsOf = (event) => {",
    "  const collection = event.url.pathname.split('/').at(-1)",
    "  return useComments(event, { collection, id: collection + '-key' })",
    "}",
    'export const comments = defineHandler({ route: "/test/comments/:name", method: "GET", handler: (_, { event }) => commentsOf(event) })',
    "export const commentsOfPage = defineHandler({ method: \"GET\", handler: ({ name }, { event }) => useComments(event, { collection: name, id: name + '-key' }) })",
    'export const cachedComments = defineHandler({ route: "/test/cached-comments/:name", method: "GET", cache: { maxAge: 60 }, handler: (_, { event }) => commentsOf(event) })',
    "const menuOf = (event) => useMenu(event, event.url.pathname.split('/').at(-1))",
    'export const menu = defineHandler({ route: "/test/menu/:name", method: "GET", cache: { maxAge: 60 }, handler: (_, { event }) => menuOf(event) })',
    'export const login = defineHandler({ route: "/test/login", method: "POST", raw: true, async handler(_, { event }) {',
    "  const { user } = await event.request.json()",
    "  await setUserSession(event, { user: { id: user } })",
    "  return { user }",
    "} })",
    'export const token = defineHandler({ route: "/test/token", method: "POST", raw: true, handler: (_, { event }) => createAccessToken(event, { name: "suite", scopes: ["read"] }) })',
  ),
  "server/token-user.ts": lines("export default async (id) => ({ id })"),
  "server/cms-users.ts": lines(
    "export default (ids) => ids.map((id) => ({ id, email: id + '@a.test', emailVerified: true }))",
  ),
  "server/db/migrations/0001_access_tokens.sql": lines(
    "create table access_tokens (",
    "  id text primary key, user_id text not null, name text not null, token_hash text not null, scopes text not null,",
    "  expires_at text, last_used_at text, created_at text not null",
    ");",
    "alter table access_tokens add column tenant_id text;",
  ),
}

const CONFIG = (database: string, isolation: Isolation) =>
  lines(
    ...["content", "db", "auth", "blob", "seo", "cms"].map(
      (name) => `import ${name} from ${JSON.stringify(join(PACKAGES, name, "src/index.ts"))}`,
    ),
    `import { defineConfig } from ${JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts"))}`,
    "export default defineConfig(() => ({",
    '  framework: "html",',
    '  preset: "bun",',
    `  site: { url: "${BASE_ORIGIN}", name: "Base", description: "The base site" },`,
    "  server: { graphql: true },",
    `  routeRules: ${JSON.stringify(
      Object.fromEntries(
        ["/test/swr/**", "/api/_content/**", ...COLLECTIONS.map(({ name }) => `/${name}/**`)].map((path) => [
          path,
          { swr: 60 },
        ]),
      ),
    )},`,
    "  use: [",
    `    content({ api: { rest: true, graphql: true }, raw: true, llms: { title: "Base", description: "All of it", sections: ${JSON.stringify(COLLECTIONS.filter(isOfApp).map(({ name }) => ({ title: name, collection: name })))} } }),`,
    `    db({ connections: { default: { connector: "bun-sqlite", path: ${JSON.stringify(database)} } } }),`,
    '    auth({ redirect: { login: "/enter" }, accessTokens: { user: "server/token-user.ts" } }),',
    "    blob(),",
    "    seo(),",
    `    cms({ users: "server/cms-users.ts"${isolation === "rows" ? "" : `, tenancy: { baseDomain: "sites.test", isolation: "database", dataDir: ${JSON.stringify(dirname(siteFile(database)))} }`} }),`,
    "  ],",
    "}))",
  )

const COMMENTS = (site: string) =>
  COLLECTIONS.filter(isStored)
    .map(({ name }) => {
      const body = JSON.stringify(["root", {}, ["p", {}, remarkOf(name)]])
      return `insert into cms_comments (tenant_id, id, collection, entry_id, author_name, body, status, created_at) values ('${site}', 'remark-${name}', '${name}', '${keyOf(name)}', 'Rae', '${body}', 'approved', '${NOW}')`
    })
    .join(";\n")

const SEED = (isolation: Isolation) => {
  const { id, host } = SITES[isolation]
  return [
    `insert into cms_tenants (id, slug, name, status, settings, created_at) values ('base', 'base', 'Base', 'active', '{}', '${NOW}')`,
    ...(isolation === "rows"
      ? [COMMENTS(id)]
      : [
          `insert into cms_tenants (id, slug, name, status, settings, created_at, isolation) values ('${id}', '${id}', 'Own', 'active', '{}', '${NOW}', 'database')`,
          `insert into cms_domains (host, tenant_id, verify_token, verified_at, is_primary) values ('${host}', '${id}', 'claim', '${NOW}', 1)`,
        ]),
    ...["ada:admin", "mel:contributor"].map((member) => {
      const [user, role] = member.split(":")
      return `insert into cms_memberships (tenant_id, user_id, role, created_at) values ('${id}', '${user}', '${role}', '${NOW}')`
    }),
  ].join(";\n")
}

/** The database of the site, as a signup makes it, with its comments. */
async function makeSiteDatabase(hamur: Awaited<ReturnType<typeof createContext>>, path: string): Promise<void> {
  const { id } = SITES.database
  const opened = openedDatabases(hamur)
  const own = opened.open(path, { connector: "bun-sqlite", path })
  await own.exec(`create table _hamur_cms_site as select '${id}' as id`)
  await migrate(own, await readMigrations(join(PACKAGES, "cms/migrations/sqlite"), "cms"))
  await own.exec(COMMENTS(id))
  await opened.close()
}

test("every read of the entries of the CMS takes a grant, or is counted with the reason it needs none", async () => {
  const src = join(import.meta.dir, "../src")
  const found: Record<string, number> = {}
  for await (const path of new Bun.Glob("**/*.ts").scan(src)) {
    const file = path.replaceAll("\\", "/")
    if (file.endsWith(".test.ts")) continue
    const text = (await Bun.file(join(src, file)).text()).replace(/^\s*(?:\/\*\*|\*|\/\/).*$/gm, "")
    const count = [...text.matchAll(UNGRANTED_READ)].length
    if (count) found[file] = count
  }
  expect(found).toEqual(Object.fromEntries(Object.entries(UNGRANTED).map(([file, [count]]) => [file, count])))
})

test("every output of the CMS is asked for by a row of OUTLETS", async () => {
  const text = await Bun.file(join(import.meta.dir, "../src/server/outputs.ts")).text()
  const named = [...text.matchAll(/\bname: (.+),\n\s*respond\b/g)].map(([, name]) => name)
  expect(named).toEqual(Object.keys(OUTPUTS))
  const rows = OUTLETS.map(({ route }) => route)
  expect(
    Object.values(OUTPUTS)
      .flat()
      .filter((route) => !rows.includes(route)),
  ).toEqual([])
})

for (const isolation of ["rows", "database"] as const)
  describe(SITES[isolation].title, () => {
    const { host } = SITES[isolation]
    const origin = `https://${host}`
    let app: FakeApp
    let server: ServedOutput
    let routes: string[]
    const cookies = new Map<string, string>()
    let token: string

    async function send(reader: Reader | "ada", ask: Ask): Promise<{ status: number; location: string; text: string }> {
      const response = await fetch(server.origin + ask.path, {
        method: ask.method ?? "GET",
        redirect: "manual",
        headers: {
          host,
          ...(ask.html ? { accept: "text/html" } : {}),
          ...(ask.json === undefined ? {} : { "content-type": "application/json", origin }),
          ...(cookies.has(reader) ? { cookie: cookies.get(reader)! } : {}),
          ...(reader === "token" ? { authorization: `Bearer ${token}` } : {}),
        },
        ...(ask.json === undefined ? {} : { body: JSON.stringify(ask.json) }),
      })
      const location = response.headers.get("location") ?? ""
      return { status: response.status, location, text: await response.text() }
    }

    async function write(
      method: string,
      path: string,
      json: unknown,
      status: number,
    ): Promise<Record<string, unknown>> {
      const answer = await send("ada", { path: `/admin/api/${path}`, method, json })
      expect([method, path, answer.status, answer.status === status ? "" : answer.text]).toEqual([
        method,
        path,
        status,
        "",
      ])
      return JSON.parse(answer.text) as Record<string, unknown>
    }

    async function publish(name: string, id: string, title: string): Promise<void> {
      const body = ["root", {}, ["p", {}, wordsOf(name)]]
      await write("POST", `c/${name}`, { id, path: `/${name}/old-address`, data: { title }, body }, 201)
      await write("POST", `c/${name}/${id}/publish`, { version: 1 }, 200)
      await write("PATCH", `c/${name}/${id}`, { version: 2, path: `/${name}/${id}` }, 200)
    }

    const schema = { type: "object", properties: { title: { type: "string" } }, required: ["title"] }

    beforeAll(async () => {
      app = await createApp(FILES)
      const database = join(app.root, ".data/site.sqlite")
      await app.write("hamur.config.ts", CONFIG(database, isolation))
      await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
      for (const name of ["adapter-html", "auth", "blob", "content", "cms", "db"])
        await symlink(join(PACKAGES, name), join(app.root, "node_modules/@hamur", name))
      await mkdir(join(app.root, ".data"), { recursive: true })
      const migrating = await createContext({ rootDir: app.root })
      expect(await runDbCommand({ command: "migrate", out: () => {} }, migrating)).toBe(0)
      if (isolation === "database") await makeSiteDatabase(migrating, siteFile(database))
      await migrating.hooks.callHook("close")
      const sqlite = new Database(database)
      sqlite.exec(SEED(isolation))
      sqlite.close()
      const hamur = await createContext({ rootDir: app.root })
      routes = hamur.serverRoutes.map(({ method, path }) => `${method ?? "*"} ${path}`)
      await build(hamur)
      const key = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
      server = await serveOutput(app.root, "bun", { HAMUR_KEY: key, HAMUR_ORIGIN: BASE_ORIGIN })
      for (const user of ["ada", "mel", "nora"]) {
        const response = await fetch(`${server.origin}/test/login`, {
          method: "POST",
          headers: { host, "content-type": "application/json" },
          body: JSON.stringify({ user }),
        })
        expect(response.status).toBe(200)
        const sent = response.headers.getSetCookie().map((cookie) => cookie.split(";")[0])
        cookies.set(user, sent.join("; "))
      }
      const made = await send("mel", { path: "/test/token", method: "POST", json: {} })
      token = (JSON.parse(made.text) as { token: string }).token
      for (const { name, read, made: isMade } of COLLECTIONS)
        if (isMade) await write("POST", "collections", { name, type: "page", schema, read }, 201)
      for (const { name } of COLLECTIONS.filter(isStored)) await publish(name, keyOf(name), titleOf(name))
      const collections = COLLECTIONS.filter(isStored).map(({ name }) => name)
      const feeds = [{ path: "/feed.xml", collections }]
      await write("PATCH", "settings", { version: 0, feeds, comments: { collections, guests: true } }, 200)
      const items = collections.map((name) => ({ label: titleOf(name), entry: `${name}/${keyOf(name)}` }))
      await write("POST", "menus", { name: "all", items }, 201)
    }, TIMEOUT)

    afterAll(async () => {
      await server?.stop()
      await app?.cleanup()
    })

    test("every route of the content and the CMS is a row of OUTLETS, or is listed with the reason it answers no entry", () => {
      const rows = new Set([...OUTLETS.map(({ route }) => route), ...Object.keys(NO_ENTRIES)])
      const own = routes.filter((route) =>
        /^\S+ \/(?:api\/_content|api\/_cms|_hamur\/content|_hamur\/cms)\//.test(route),
      )
      expect(own.length).toBeGreaterThan(0)
      expect(
        own.filter((route) => !rows.has(route)).map((route) => `${route} answers entries and is no row of OUTLETS`),
      ).toEqual([])
    })

    for (const outlet of OUTLETS)
      test(outlet.route, async () => {
        const { ask, of = () => true, shows = titleOf, refused = () => "", refusedWith = () => 200 } = outlet
        for (const round of [1, 2])
          for (const collection of COLLECTIONS.filter(of))
            for (const reader of READERS) {
              const { name, read } = collection
              const as = outlet.as === "everyone" || (reader === "token" && !outlet.takesToken) ? "visitor" : reader
              const asked = ask(name)
              const { status, location, text } = await send(reader, asked)
              const answer = `${location}\n${text}`
              const label = `${round}, ${name} for ${reader}: ${status}`
              if (mayRead(read, as)) expect(answer, label).toContain(shows(name))
              else {
                const named = decodeURIComponent(asked.path)
                const secrets = [titleOf(name), wordsOf(name), keyOf(name), remarkOf(name)].filter(
                  (secret) => !named.includes(secret),
                )
                expect(status, label).toBe(refusedWith(collection, reader))
                expect(answer.replaceAll('\\"', '"'), label).toContain(refused(name))
                expect(
                  secrets.filter((secret) => answer.includes(secret)),
                  label,
                ).toEqual([])
              }
            }
      })

    test("an address that an entry has and one that is free answer a refused reader alike", async () => {
      const same = async (reader: Reader, at: (id: string) => Ask, id: string) => {
        const [taken, free] = await Promise.all(
          [id, "nothing-here"].map(async (key) => {
            const { status, location, text } = await send(reader, at(key))
            return [status, location.replaceAll(key, "<id>"), text.replaceAll(key, "<id>")]
          }),
        )
        expect(taken).toEqual(free)
        return taken!
      }
      for (const { name, read } of COLLECTIONS.filter(
        (collection) => isStored(collection) && collection.read !== "everyone",
      ))
        for (const reader of READERS.filter((one) => !mayRead(read, one))) {
          const [status] = await same(reader, (id) => ({ path: `/api/_cms/${name}/${id}` }), keyOf(name))
          expect([name, reader, status]).toEqual([name, reader, 404])
        }
      const page = (name: string) => (id: string) => ({ path: `/${name}/${id}`, html: true }) as const
      for (const name of ["guides", "board", "manual"]) {
        const [status, location] = await same("visitor", page(name), keyOf(name))
        expect([name, status, location]).toEqual([name, 302, `/enter?redirect=%2F${name}%2F<id>`])
      }
      expect((await send("nora", page("board")(keyOf("board")))).status).toBe(404)
    })

    // mel may read each entry and save none: they are ada's.
    test("the document several type in and its messages are for who may save the entry, and who has it open for its members", async () => {
      const tab = "tab-of-reader"
      const message = { form: 1, doc: "any", known: {}, version: 1 }
      for (const { name } of COLLECTIONS.filter(isStored)) {
        const path = `/admin/api/c/${name}/${keyOf(name)}`
        const ask = (reader: Reader | "ada", action: string, json: unknown) =>
          send(reader, { path: `${path}/${action}`, method: "POST", json })
        const opened = await ask("ada", "document", { tab })
        expect([name, opened.status, opened.text.includes(wordsOf(name))]).toEqual([name, 200, true])
        for (const reader of READERS)
          for (const [action, json] of [
            ["document", { tab }],
            ["typing", { tab, message }],
            ["presence", { tab }],
          ] as const) {
            // A member who may read the drafts sees who has the entry open, on a stream that has no message.
            if (action === "presence" && reader === "mel") continue
            const { status, text } = await ask(reader, action, json)
            const label = `${action} of ${name} for ${reader}: ${status} ${text}`
            expect(status, label).toBe(reader === "visitor" || reader === "token" ? 401 : 403)
            expect(
              [titleOf(name), wordsOf(name), "ada"].filter((secret) => text.includes(secret)),
              label,
            ).toEqual([])
          }
      }
    })

    test("what is asked for is in the database of the site, and in no other", () => {
      const database = join(app.root, ".data/site.sqlite")
      const sitesIn = (path: string, table: string) => {
        const sqlite = new Database(path, { readonly: true })
        const rows = sqlite.query<{ tenant_id: string }, []>(`select distinct tenant_id from ${table}`).all()
        sqlite.close()
        return rows.map(({ tenant_id }) => tenant_id)
      }
      for (const table of ["cms_entries", "cms_collections", "cms_comments", "cms_menus"]) {
        expect([table, sitesIn(database, table)]).toEqual([table, isolation === "rows" ? ["base"] : []])
        if (isolation === "database") expect([table, sitesIn(siteFile(database), table)]).toEqual([table, ["own"]])
      }
    })

    test("a comment is taken from a reader who may read the entry alone, and refused as on an entry that is not there", async () => {
      // Five posts, the most one sender has in a minute.
      const posts: Array<[name: string, reader: Reader, status: number]> = [
        ["guides", "visitor", 404],
        ["board", "visitor", 404],
        ["board", "nora", 404],
        ["guides", "nora", 201],
        ["board", "mel", 201],
      ]
      for (const [name, reader, status] of posts) {
        const path = `/api/_cms/comments/${name}?entry=${keyOf(name)}`
        const sent = await send(reader, { path, method: "POST", json: { name: reader, text: "Hello" } })
        expect([name, reader, sent.status]).toEqual([name, reader, status])
        expect(JSON.parse(sent.text)).toEqual(
          status === 404 ? { message: "There is nothing here to comment on" } : { status: "pending" },
        )
      }
    })

    test("a preview link opens its one entry to whoever holds it, and nothing else of the collection", async () => {
      await publish("board", "second", "Title-second")
      const link = async (path?: string) => {
        const { url } = await write(
          "POST",
          `c/board/${keyOf("board")}/preview`,
          path === undefined ? {} : { path },
          200,
        )
        const { pathname, search } = new URL(url as string, origin)
        return pathname + search
      }
      const query = await link("/test/query/board")
      const page = await link()
      for (const reader of ["visitor", "nora"] as const) {
        const list = await send(reader, { path: query })
        expect([reader, (JSON.parse(list.text) as Array<{ id: string }>).map(({ id }) => id)]).toEqual([
          reader,
          [keyOf("board")],
        ])
        const opened = await send(reader, { path: page, html: true })
        expect([reader, opened.status, opened.text.includes(wordsOf("board"))]).toEqual([reader, 200, true])
        expect((await send(reader, { path: query.replace(/signature=.{4}/, "signature=AAAA") })).text).toBe("[]")
        expect((await send(reader, { path: "/test/query/board" })).text).toBe("[]")
      }
    })

    test("closing a collection takes it out of every stored answer, and opening it puts it back", async () => {
      const name = "shows"
      await write("POST", "collections", { name, type: "page", schema }, 201)
      await publish(name, keyOf(name), titleOf(name))
      const feeds = [{ path: "/feed.xml", collections: ["news", name] }]
      await write("PATCH", "settings", { version: 1, feeds, comments: { collections: [name], guests: true } }, 200)
      const item = { label: titleOf(name), entry: `${name}/${keyOf(name)}` }
      await write("POST", "menus", { name: "main", items: [item] }, 201)
      const paths = [
        `/api/_cms/${name}`,
        `/test/cached/${name}`,
        `/test/swr/${name}`,
        `/test/cached-comments/${name}`,
        "/test/menu/main",
        "/sitemap.xml",
        "/feed.xml",
      ]
      const shown = async (reader: Reader) =>
        Promise.all(
          paths.map(async (path) => {
            const { text } = await send(reader, { path })
            return [path, [titleOf(name), keyOf(name)].some((secret) => text.includes(secret))]
          }),
        )
      const all = (value: boolean) => paths.map((path) => [path, value])
      for (let round = 0; round < 2; round++) expect(await shown("visitor")).toEqual(all(true))
      await write("PATCH", `collections/${name}`, { version: 1, read: "signedIn" }, 200)
      expect(await shown("nora")).toEqual(paths.map((path) => [path, path.includes(name)]))
      for (let round = 0; round < 2; round++) expect(await shown("visitor")).toEqual(all(false))
      expect((await send("visitor", { path: "/feed.xml" })).text).toContain(titleOf("news"))
      await write("PATCH", `collections/${name}`, { version: 2, read: "everyone" }, 200)
      expect(await shown("visitor")).toEqual(all(true))
    })
  })
