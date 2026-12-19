import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { Database } from "bun:sqlite"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, serveOutput, type FakeApp, type ServedOutput } from "../../../tests/utils/app.ts"
import { runDbCommand } from "../../db/src/cli.ts"
import { parse } from "../../hamur/src/shared/serialize.ts"

const PACKAGES = join(import.meta.dir, "../..")
const TIMEOUT = 240_000
const KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
const NOW = "2026-12-18T00:00:00.000Z"

/** One site of the deployment: its host, the words only its data holds and the user who administers it. */
interface Site {
  id: string
  host: string
  mark: string
  user: string
  token: string
  invite: string
  preview: string
  hash: string
}

const site = (id: string, host: string, mark: string, user: string): Site => ({
  id,
  host,
  mark,
  user,
  token: "",
  invite: "",
  preview: "",
  hash: "",
})

/** A is on the config list, S is a row of the CMS's own tables as a signup writes it, and BASE is the site no tenant owns. */
const A = site("a", "a.test", "alphamark", "ada")
const S = site("s", "s.test", "sigmamark", "sam")
const BASE = site("base", "base.test", "basemark", "bea")
const SITES = [A, S, BASE]

/** What no answer of a site's host may hold of another site: its words, its ids and its collection. */
const secretsOf = (site: Site) => [site.mark, "only-" + site.id, "events" + site.id, site.hash].filter(Boolean)

/** A request, and whose credentials it carries when it is sent to a host that is not the one they were made on. */
interface Ask {
  path: string
  method?: string
  json?: unknown
  /** "host" (the default under the admin) is the session of the host asked, "owner" the session of the site the request is made for, copied to another host, "user" the one of the owner's user as signed in on the host asked. */
  session?: "host" | "owner" | "user" | "none"
  /** The access token of the owner. */
  bearer?: true
  /** Which host the "origin" header names: the owner's, as a page of the owner's site that was sent to another host would. */
  origin?: "owner"
  /** The user whose session "user" carries, when it is not the owner's. */
  as?: string
  /** A browser's request for a page. */
  html?: true
}

/**
 * A route and what it answers. Each item that adds a route adds its rows here, and nothing else: the suite sends every row to every host,
 * twice (the second time the caches hold the first answer), and fails on an answer that holds a word, id or host of another site.
 */
interface Row {
  route: string
  /** The request that names the owner's data. A row that is shared names none, so every host gets the same one. */
  ask: (owner: Site) => Ask
  shared?: boolean
  /** The status the owner's host answers (every host's, when the row is shared). Default 200. */
  own?: number
  /** The status another host answers to the owner's request. Default the same as "own". */
  other?: number
  /** What the other host's answer says. */
  says?: string
  /** What the answer of the site it is made for holds, headers included. */
  shows?: (site: Site) => string
  /** The answer holds addresses, so another site's host is a secret too. */
  hosts?: boolean
  /** A write that must be refused: the database is the same after it, and the owner's own answer is not asked. */
  refused?: boolean
}

const admin = (path: string) => "/admin/api/" + path
const only = (site: Site) => "only-" + site.id

const ROWS: Row[] = [
  { route: "GET admin/api/dashboard", ask: () => ({ path: admin("dashboard") }), shared: true, shows: (s) => s.mark },
  { route: "GET admin/api/c/posts", ask: () => ({ path: admin("c/posts") }), shared: true, shows: (s) => s.mark },
  {
    route: "GET admin/api/c/posts/hello",
    ask: () => ({ path: admin("c/posts/hello") }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "GET admin/api/c/posts/draft",
    ask: () => ({ path: admin("c/posts/draft") }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "GET admin/api/c/posts/<own>",
    ask: (o) => ({ path: admin("c/posts/" + only(o)) }),
    other: 404,
    says: "no entry",
    shows: (s) => s.mark,
  },
  {
    route: "GET admin/api/c/events<own>",
    ask: (o) => ({ path: admin("c/events" + o.id) }),
    other: 404,
    says: "no collection",
    shows: (s) => s.mark,
  },
  {
    route: "GET admin/api/collections",
    ask: () => ({ path: admin("collections") }),
    shared: true,
    shows: (s) => "events" + s.id,
  },
  { route: "GET admin/api/menus", ask: () => ({ path: admin("menus") }), shared: true, shows: (s) => s.mark },
  { route: "GET admin/api/redirects", ask: () => ({ path: admin("redirects") }), shared: true, shows: (s) => only(s) },
  { route: "GET admin/api/invites", ask: () => ({ path: admin("invites") }), shared: true, shows: (s) => s.mark },
  { route: "GET admin/api/settings", ask: () => ({ path: admin("settings") }), shared: true, shows: (s) => s.mark },
  {
    route: "PATCH admin/api/c/posts/<own>",
    ask: (o) => ({
      path: admin("c/posts/" + only(o)),
      method: "PATCH",
      json: { version: 2, data: { title: "Taken" } },
    }),
    other: 404,
    says: "does not exist",
    refused: true,
  },
  {
    route: "POST admin/api/c/posts/<own>/publish",
    ask: (o) => ({ path: admin("c/posts/" + only(o) + "/publish"), method: "POST", json: { version: 2 } }),
    other: 404,
    says: "does not exist",
    refused: true,
  },
  {
    route: "POST admin/api/c/posts/<own>/unpublish",
    ask: (o) => ({ path: admin("c/posts/" + only(o) + "/unpublish"), method: "POST", json: { version: 2 } }),
    other: 404,
    says: "does not exist",
    refused: true,
  },
  {
    route: "POST admin/api/c/posts/<own>/preview",
    ask: (o) => ({ path: admin("c/posts/" + only(o) + "/preview"), method: "POST", json: { path: "/test/view" } }),
    other: 404,
    says: "no entry",
    refused: true,
  },
  {
    route: "DELETE admin/api/c/posts/<own>",
    ask: (o) => ({ path: admin("c/posts/" + only(o)), method: "DELETE", json: { version: 2 } }),
    other: 404,
    says: "does not exist",
    refused: true,
  },
  {
    route: "POST admin/api/c/events<own>",
    ask: (o) => ({ path: admin("c/events" + o.id), method: "POST", json: { id: "taken", data: { title: "Taken" } } }),
    other: 404,
    says: "no collection",
    refused: true,
  },
  {
    route: "DELETE admin/api/collections/events<own>",
    ask: (o) => ({ path: admin("collections/events" + o.id), method: "DELETE", json: { version: 1 } }),
    other: 404,
    says: "no collection",
    refused: true,
  },
  {
    route: "POST admin/api/invites/accept",
    ask: (o) => ({ path: admin("invites/accept"), method: "POST", json: { token: o.invite } }),
    other: 400,
    says: "This invite is used, cancelled or expired. Ask for a new one.",
    refused: true,
  },
  {
    route: "GET admin/api/dashboard as the owner's user signed in on this host",
    ask: () => ({ path: admin("dashboard"), session: "user" }),
    other: 403,
    says: "You are not a member of this site.",
  },
  {
    route: "PATCH admin/api/c/posts/<own> as the owner's user signed in on this host",
    ask: (o) => ({
      path: admin("c/posts/" + only(o)),
      method: "PATCH",
      json: { version: 2, data: { title: "Taken" } },
      session: "user",
    }),
    other: 403,
    says: "You are not a member of this site.",
    refused: true,
  },
  {
    route: "POST admin/api/c/posts from the owner's origin",
    ask: () => ({
      path: admin("c/posts"),
      method: "POST",
      json: { id: "taken", data: { title: "Taken" } },
      origin: "owner",
    }),
    other: 403,
    says: "Cross-origin request blocked",
    refused: true,
  },
  {
    route: "GET admin/api/dashboard with the owner's session",
    ask: () => ({ path: admin("dashboard"), session: "owner" }),
    other: 401,
    says: "This session is not valid for this site",
  },
  {
    route: "GET /test/me with the owner's session",
    ask: () => ({ path: "/test/me", session: "owner" }),
    other: 401,
    says: "This session is not valid for this site",
  },
  {
    route: "GET /test/whoami with the owner's token",
    ask: () => ({ path: "/test/whoami", session: "none", bearer: true }),
    other: 401,
    says: "This token is not valid for this site",
  },
  { route: "GET /api/_cms/posts", ask: () => ({ path: "/api/_cms/posts" }), shared: true, shows: (s) => s.mark },
  {
    route: "GET /api/_cms/posts/hello",
    ask: () => ({ path: "/api/_cms/posts/hello" }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "GET /api/_cms/posts/<own>",
    ask: (o) => ({ path: "/api/_cms/posts/" + only(o) }),
    other: 404,
    says: "no entry",
    shows: (s) => s.mark,
  },
  { route: "GET /api/_cms/posts/draft", ask: () => ({ path: "/api/_cms/posts/draft" }), shared: true, own: 404 },
  {
    route: "GET /api/_cms/events<own>",
    ask: (o) => ({ path: "/api/_cms/events" + o.id }),
    other: 404,
    says: "no collection",
    shows: (s) => s.mark,
  },
  {
    route: "GET /api/_cms/events<own>/hello",
    ask: (o) => ({ path: "/api/_cms/events" + o.id + "/hello" }),
    other: 404,
    says: "no collection",
    shows: (s) => s.mark,
  },
  {
    route: "queryCollection in a server route",
    ask: () => ({ path: "/test/posts" }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "GET /api/_content/posts",
    ask: () => ({ path: "/api/_content/posts" }),
    shared: true,
    shows: (s) => s.mark,
  },
  {
    route: "POST /api/graphql",
    ask: () => ({ path: "/api/graphql", method: "POST", json: { query: "{ posts { title } }" } }),
    shared: true,
    shows: (s) => s.mark,
  },
  { route: "GET /hello.md", ask: () => ({ path: "/hello.md" }), shared: true, shows: (s) => s.mark },
  { route: "GET /<own>.md", ask: (o) => ({ path: "/" + only(o) + ".md" }), other: 200, shows: (s) => s.mark },
  {
    route: "GET /sitemap.xml",
    ask: () => ({ path: "/sitemap.xml" }),
    shared: true,
    hosts: true,
    shows: (s) => "https://" + s.host + "/hello",
  },
  { route: "GET /llms.txt", ask: () => ({ path: "/llms.txt" }), shared: true, shows: (s) => s.mark },
  { route: "GET /llms-full.txt", ask: () => ({ path: "/llms-full.txt" }), shared: true, shows: (s) => s.mark },
  { route: "GET /feed.xml", ask: () => ({ path: "/feed.xml" }), shared: true, shows: (s) => s.mark },
  {
    route: "GET /_hamur/cms/search/posts.<hash>.json",
    ask: (o) => ({ path: "/_hamur/cms/search/posts." + o.hash + ".json" }),
    other: 404,
    shows: (s) => s.mark,
  },
  { route: "useMenu in a server route", ask: () => ({ path: "/test/menu" }), shared: true, shows: (s) => s.mark },
  { route: "GET / (the page's payload)", ask: () => ({ path: "/", html: true }), shared: true, shows: (s) => s.hash },
  { route: "a handler with cache", ask: () => ({ path: "/test/cached" }), shared: true, shows: (s) => s.mark },
  { route: "a route rule with swr", ask: () => ({ path: "/test/swr" }), shared: true, shows: (s) => s.mark },
  {
    route: "GET <old path> of a redirect",
    ask: (o) => ({ path: "/old-" + o.id }),
    own: 301,
    other: 200,
    shows: (s) => only(s),
  },
  {
    route: "a preview link of the owner's draft",
    ask: (o) => ({ path: o.preview, session: "none" }),
    other: 204,
    shows: (s) => "Draft " + s.mark,
  },
]

const lines = (...parts: string[]) => parts.join("\n") + "\n"

const CONTENT_CONFIG = lines(
  'import { defineCollection, defineContentConfig } from "@hamur/content"',
  'const title = { type: "object", properties: { title: { type: "string" } }, required: ["title"] }',
  "const schema = {",
  '  "~standard": {',
  "    version: 1,",
  '    vendor: "test",',
  "    validate: (value) =>",
  '      typeof value?.title === "string" ? { value } : { issues: [{ message: "Expected a string", path: [{ key: "title" }] }] },',
  "    jsonSchema: { input: () => title, output: () => title },",
  "  },",
  "}",
  'export default defineContentConfig({ collections: { posts: defineCollection({ type: "page", store: "db", expose: true, schema }) } })',
)

const SERVER_FILES: Record<string, string> = {
  "server/index.ts": lines(
    'export { login, me, token, whoami } from "./session.ts"',
    'export { cached, menu, posts, swr, view } from "./content.ts"',
  ),
  "server/session.ts": lines(
    'import { requireAccessToken } from "@hamur/auth/middleware"',
    'import { createAccessToken, getUserSession, setUserSession } from "@hamur/auth/server"',
    'import { defineHandler } from "hamur/server"',
    'export const login = defineHandler({ route: "/test/login", method: "POST", raw: true, async handler(_, { event }) {',
    "  const { user } = await event.request.json()",
    "  await setUserSession(event, { user: { id: user } })",
    "  return { user }",
    "} })",
    'export const me = defineHandler({ route: "/test/me", method: "GET", handler: async (_, { event }) => (await getUserSession(event)).user ?? null })',
    'export const token = defineHandler({ route: "/test/token", method: "POST", raw: true, handler: (_, { event }) => createAccessToken(event, { name: "suite", scopes: ["read"] }) })',
    'export const whoami = defineHandler({ route: "/test/whoami", method: "GET", middleware: [requireAccessToken], handler: (_, { context }) => ({ user: context.user.id }) })',
  ),
  "server/content.ts": lines(
    'import { queryCollection } from "@hamur/content/server"',
    'import { useMenu } from "@hamur/cms/server"',
    'import { defineHandler } from "hamur/server"',
    'const titles = async (event) => (await queryCollection(event, "posts").select("title").all()).map((entry) => entry.title).sort()',
    'export const posts = defineHandler({ route: "/test/posts", method: "GET", handler: (_, { event }) => titles(event) })',
    'export const cached = defineHandler({ route: "/test/cached", method: "GET", cache: { maxAge: 60 }, handler: (_, { event }) => titles(event) })',
    'export const menu = defineHandler({ route: "/test/menu", method: "GET", handler: (_, { event }) => useMenu(event, "main") })',
    'export const swr = defineHandler({ route: "/test/swr", method: "GET", handler: (_, { event }) => titles(event) })',
    'export const view = defineHandler({ route: "/test/view", method: "GET", handler: async (_, { event }) =>',
    '  (await queryCollection(event, "posts").all()).find((entry) => entry.id === "draft")?.title ?? null })',
  ),
  "server/cms-users.ts": lines(
    'import type { CmsUsers } from "@hamur/cms/server"',
    'export default ((ids) => ids.map((id) => ({ id, email: id + "@a.test", emailVerified: true }))) satisfies CmsUsers',
  ),
  "server/token-user.ts": lines('export default async (id) => ({ id, role: "member" })'),
  "server/db/migrations/0001_access_tokens.sql": lines(
    "create table access_tokens (",
    "  id text primary key, user_id text not null, name text not null, token_hash text not null, scopes text not null,",
    "  expires_at text, last_used_at text, created_at text not null",
    ");",
    "alter table access_tokens add column tenant_id text;",
  ),
}

const CONFIG = (database: string) =>
  lines(
    ...["content", "db", "auth", "blob", "seo", "cms"].map(
      (name) => "import " + name + " from " + JSON.stringify(join(PACKAGES, name, "src/index.ts")),
    ),
    "import { defineConfig } from " + JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts")),
    "export default defineConfig(() => ({",
    '  framework: "html",',
    '  preset: "bun",',
    '  site: { url: "https://base.test", name: "Base", description: "The base site", tenants: [{ id: "a", hosts: ["a.test"], url: "https://a.test", name: "Alpha" }] },',
    "  server: { graphql: true },",
    '  routeRules: { "/test/swr": { swr: 60 } },',
    "  use: [",
    '    content({ api: { rest: true, graphql: true }, raw: true, llms: { title: "Base", description: "All of it", sections: [{ title: "Posts", collection: "posts" }] } }),',
    '    db({ connections: { default: { connector: "bun-sqlite", path: ' + JSON.stringify(database) + " } } }),",
    '    auth({ redirect: { login: "/enter" }, accessTokens: { user: "server/token-user.ts" } }),',
    "    blob(),",
    "    seo(),",
    '    cms({ users: "server/cms-users.ts", search: { collections: ["posts"] }, tenancy: { baseDomain: "sites.test", signup: false } }),',
    "  ],",
    "}))",
  )

let app: FakeApp
let server: ServedOutput
let database: string
const cookies = new Map<string, string>()

/** A request as the browser of site "host" sends it, with the credentials "ask" names; a redirect is answered, not followed. */
async function send(owner: Site, host: Site, ask: Ask): Promise<{ status: number; text: string }> {
  const headers: Record<string, string> = { host: host.host, ...(ask.html ? { accept: "text/html" } : {}) }
  const mode = ask.session ?? (ask.path.startsWith("/admin/") ? "host" : "none")
  if (mode === "owner") headers.cookie = cookies.get(owner.user + "@" + owner.host)!
  if (mode === "host") headers.cookie = cookies.get(host.user + "@" + host.host)!
  if (mode === "user") headers.cookie = cookies.get((ask.as ?? owner.user) + "@" + host.host)!
  if (ask.bearer) headers.authorization = "Bearer " + owner.token
  if (ask.json !== undefined) {
    headers["content-type"] = "application/json"
    headers.origin = "https://" + (ask.origin === "owner" ? owner.host : host.host)
  }
  const response = await fetch(server.origin + ask.path, {
    method: ask.method ?? "GET",
    redirect: "manual",
    headers,
    ...(ask.json === undefined ? {} : { body: JSON.stringify(ask.json) }),
  })
  const header = [...response.headers].map(([name, value]) => name + ": " + value)
  return { status: response.status, text: header.join("\n") + "\n\n" + (await response.text()) }
}

const call = (host: Site, path: string, init: { method?: string; json?: unknown } = {}) =>
  send(host, host, { path, session: "host", ...init })

const jsonOf = (answer: { text: string }) =>
  JSON.parse(answer.text.slice(answer.text.indexOf("\n\n") + 2)) as Record<string, any>

async function signIn(user: string, host: string): Promise<void> {
  const response = await fetch(server.origin + "/test/login", {
    method: "POST",
    headers: { host, "content-type": "application/json" },
    body: JSON.stringify({ user }),
  })
  expect(response.status).toBe(200)
  cookies.set(
    user + "@" + host,
    response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; "),
  )
}

/** A write of the site's own admin that must succeed. */
async function write(
  site: Site,
  method: string,
  path: string,
  json: unknown,
  status: number,
): Promise<Record<string, any>> {
  const answer = await call(site, admin(path), { method, json })
  expect([site.id, method, path, answer.status, answer.status === status ? "" : answer.text]).toEqual([
    site.id,
    method,
    path,
    status,
    "",
  ])
  return jsonOf(answer)
}

const md = (words: string) => ["root", {}, ["p", {}, words]]

async function seed(site: Site): Promise<void> {
  const entries: Array<[id: string, title: string, published: boolean]> = [
    ["hello", "Hello " + site.mark, true],
    [only(site), "Only " + site.mark, true],
    ["draft", "Draft " + site.mark, false],
  ]
  for (const [id, title, published] of entries) {
    await write(site, "POST", "c/posts", { id, path: "/" + id, data: { title }, body: md("Words " + site.mark) }, 201)
    if (published) await write(site, "POST", "c/posts/" + id + "/publish", { version: 1 }, 200)
  }
  const events = "events" + site.id
  const schema = { type: "object", properties: { title: { type: "string" } }, required: ["title"] }
  await write(site, "POST", "collections", { name: events, type: "page", schema }, 201)
  await write(
    site,
    "POST",
    "c/" + events,
    { id: "hello", path: "/" + events + "/hello", data: { title: "Event " + site.mark } },
    201,
  )
  await write(site, "POST", "c/" + events + "/hello/publish", { version: 1 }, 200)
  await write(
    site,
    "POST",
    "menus",
    { name: "main", items: [{ label: "Menu " + site.mark, url: "https://x.test" }] },
    201,
  )
  await write(site, "POST", "redirects", { from: "/old-" + site.id, to: "/" + only(site), status: 301 }, 201)
  await write(
    site,
    "PATCH",
    "settings",
    { feeds: [{ path: "/feed.xml", collections: ["posts"], title: "Feed " + site.mark }] },
    200,
  )
  const link = new URL(
    (await write(site, "POST", "c/posts/draft/preview", { path: "/test/view" }, 200)).url,
    "https://x.test",
  )
  site.preview = link.pathname + link.search
  const made = await call(site, "/test/token", { method: "POST", json: {} })
  expect(made.status).toBe(200)
  site.token = jsonOf(made).token
}

/** The hash of the site's search index once the task that builds it has run. */
async function searchHash(site: Site): Promise<string> {
  const until = Date.now() + 60_000
  for (;;) {
    const html = await (await fetch(server.origin + "/", { headers: { host: site.host, accept: "text/html" } })).text()
    const payload = /id="__hamur_payload"[^>]*>(.*?)<\/script>/s.exec(html)
    const hash = payload
      ? (parse(payload[1]!) as { modules: { cms: { search: { posts: string | null } } } }).modules.cms.search.posts
      : null
    if (hash) {
      const file = await fetch(server.origin + "/_hamur/cms/search/posts." + hash + ".json", {
        headers: { host: site.host },
      })
      if (file.status === 200 && ((await file.json()) as { terms: string[] }).terms.includes(site.mark)) return hash
    }
    if (Date.now() > until) throw new Error("the search index of " + site.id + " was not built")
    await Bun.sleep(250)
  }
}

const TABLES = [
  "cms_entries",
  "cms_collections",
  "cms_menus",
  "cms_redirects",
  "cms_invites",
  "cms_memberships",
  "cms_tenants",
  "cms_domains",
]

/** Every row of the tables a request of the admin may write. */
function stored(): unknown[] {
  const sqlite = new Database(database, { readonly: true })
  try {
    return TABLES.map((table) => sqlite.query("select * from " + table + " order by 1, 2, 3").all())
  } finally {
    sqlite.close()
  }
}

beforeAll(async () => {
  app = await createApp({
    "app/pages/index.ts": lines(
      'import { useSearchCollection } from "@hamur/content/html"',
      'export default () => "home " + useSearchCollection("posts").status',
    ),
    "app/pages/[...slug].ts": 'export default () => "app page"',
    "content.config.ts": CONTENT_CONFIG,
    ...SERVER_FILES,
  })
  database = join(app.root, ".data/site.sqlite")
  await app.write("hamur.config.ts", CONFIG(database))
  await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
  for (const name of ["adapter-html", "auth", "content", "cms"])
    await symlink(join(PACKAGES, name), join(app.root, "node_modules/@hamur", name))
  await mkdir(join(app.root, ".data"), { recursive: true })
  const migrating = await createContext({ rootDir: app.root })
  expect(await runDbCommand({ command: "migrate", out: () => {} }, migrating)).toBe(0)
  await migrating.hooks.callHook("close")
  const sqlite = new Database(database)
  const tenant = sqlite.prepare(
    "insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (?, ?, ?, 'free', ?, '{}', ?)",
  )
  for (const [id, name, status] of [
    ["a", "Alpha", "active"],
    ["s", "Sigma", "active"],
    ["base", "Base", "active"],
    ["z", "Zeta", "suspended"],
  ])
    tenant.run(id!, id!, name!, status!, NOW)
  const domain = sqlite.prepare(
    "insert into cms_domains (host, tenant_id, verify_token, verified_at, is_primary) values (?, ?, 'token', ?, 1)",
  )
  domain.run("s.test", "s", NOW)
  domain.run("z.test", "z", NOW)
  const member = sqlite.prepare(
    "insert into cms_memberships (tenant_id, user_id, role, created_at) values (?, ?, ?, ?)",
  )
  for (const [id, user, role] of [
    ["a", "ada", "admin"],
    ["s", "sam", "admin"],
    ["base", "bea", "admin"],
    ["a", "gus", "editor"],
    ["s", "gus", "author"],
  ])
    member.run(id!, user!, role!, NOW)
  const invite = sqlite.prepare(
    "insert into cms_invites (tenant_id, token_hash, email, role, invited_by, expires_at) values (?, ?, ?, 'editor', ?, ?)",
  )
  for (const site of SITES) {
    site.invite = (site.id + "-").padEnd(43, "t")
    const hash = new Bun.CryptoHasher("sha256").update(site.invite).digest("hex")
    invite.run(site.id, hash, site.mark + "@x.test", site.user, new Date(Date.now() + 3_600_000).toISOString())
  }
  sqlite.close()
  await build(await createContext({ rootDir: app.root }))
  server = await serveOutput(app.root, "bun", { HAMUR_KEY: KEY, HAMUR_ORIGIN: "https://base.test" })
  for (const site of SITES) for (const host of SITES) await signIn(site.user, host.host)
  for (const site of SITES) await signIn("gus", site.host)
  for (const site of SITES) await seed(site)
  const hashes = await Promise.all(SITES.map(searchHash))
  SITES.forEach((site, index) => (site.hash = hashes[index]!))
}, TIMEOUT)

afterAll(async () => {
  await server?.stop()
  await app?.cleanup()
})

/** The words, ids and hosts of the sites other than "host" that its answer holds, but for those the request itself names. */
function crossed(host: Site, row: Row, ask: Ask, text: string): string[] {
  const named = ask.path + JSON.stringify(ask.json ?? "")
  return SITES.filter((site) => site !== host)
    .flatMap((site) => [...secretsOf(site), ...(row.hosts ? [site.host] : [])])
    .filter((secret) => !named.includes(secret) && text.includes(secret))
}

describe("every route, on every host", () => {
  for (const row of ROWS) {
    test(row.route, async () => {
      const before = row.refused ? stored() : undefined
      for (const round of [1, 2])
        for (const owner of row.shared ? [A] : SITES)
          for (const host of SITES) {
            const ask = row.ask(owner)
            const mine = row.shared || host === owner
            if (mine && row.refused) continue
            const answer = await send(owner, host, ask)
            const label = [round, row.route, "request of " + owner.id + " to " + host.id, answer.status]
            const wanted = mine ? (row.own ?? 200) : (row.other ?? row.own ?? 200)
            expect(answer.status, label.join(" ")).toBe(wanted)
            if (!mine && row.says) expect(answer.text, label.join(" ")).toContain(row.says)
            if (mine && row.shows) expect(answer.text, label.join(" ")).toContain(row.shows(host))
            expect(crossed(host, row, ask, answer.text), label.join(" ")).toEqual([])
          }
      if (before) expect(stored()).toEqual(before)
    })
  }
})

describe("a host no site owns, and a site that is suspended", () => {
  const ask = (host: string, path: string) =>
    fetch(server.origin + path, { headers: { host, accept: "text/html" }, redirect: "manual" })

  test("an unowned host is 404 on every path, with none of the base site's content", async () => {
    for (const path of [
      "/",
      "/hello.md",
      "/llms.txt",
      "/sitemap.xml",
      "/api/_cms/posts",
      "/api/_content/posts",
      "/admin/api/dashboard",
    ]) {
      const answer = await ask("nobody.test", path)
      expect([path, answer.status, answer.headers.get("cache-control")]).toEqual([path, 404, "no-store"])
      expect(await answer.text()).toBe("No site answers at this address.")
    }
  })

  test("a suspended site is 503 on every path, and a site beside it is not", async () => {
    for (const path of ["/", "/hello.md", "/llms.txt", "/sitemap.xml", "/api/_cms/posts", "/api/_content/posts"]) {
      const answer = await ask("z.test", path)
      expect([path, answer.status, answer.headers.get("retry-after")]).toEqual([path, 503, "3600"])
      expect(await answer.text()).toBe("This site is suspended.")
    }
    expect((await ask("a.test", "/hello.md")).status).toBe(200)
  })
})

describe("a session copied to another site", () => {
  test("is a 401 and a set-cookie that clears it, and the owner's host still takes it", async () => {
    const copied = await send(A, S, { path: "/test/me", session: "owner" })
    expect(copied.status).toBe(401)
    expect(copied.text.toLowerCase()).toMatch(/set-cookie: [^\n]*max-age=0/)
    expect((await send(A, A, { path: "/test/me", session: "owner" })).status).toBe(200)
  })
})

describe("one user, two sites", () => {
  test("gus is an editor of A and an author of S: he edits an entry of another user on A and not on S", async () => {
    const as = (host: Site, method: string, path: string, json?: unknown) =>
      send(A, host, { path: admin(path), method, ...(json === undefined ? {} : { json }), session: "user", as: "gus" })
    for (const host of [A, S]) {
      const created = await as(host, "POST", "c/posts", { id: "by-gus", path: "/by-gus", data: { title: "By gus" } })
      expect([host.id, created.status]).toEqual([host.id, 201])
    }
    const edit = (host: Site) =>
      as(host, "PATCH", "c/posts/hello", { version: 2, data: { title: "Hello " + host.mark } })
    expect((await edit(A)).status).toBe(200)
    const refused = await edit(S)
    expect([refused.status, jsonOf(refused)]).toEqual([403, { message: "Forbidden" }])
    const outside = await as(BASE, "GET", "dashboard")
    expect([outside.status, jsonOf(outside)]).toEqual([403, { message: "You are not a member of this site." }])
  })
})
