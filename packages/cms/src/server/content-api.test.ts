import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { ContentEntry } from "@hamur/content"
import { bypassCache, defineMiddleware, useDraftMode, type HamurEvent, type StandardSchemaV1 } from "hamur/server"
import { importArchive } from "../import/archive.ts"
import { importMarkdown } from "../import/markdown.ts"
import { createSite } from "../import/site.ts"
import { tarBytes } from "../import/untar.ts"
import { importWordPress, TYPES } from "../import/wordpress.ts"
import { createAppHandler } from "../../../hamur/src/runtime/handler.ts"
import { functionInternals } from "../../../hamur/src/runtime/function.ts"
import { setAuthz } from "../../../hamur/src/server/authz/define.ts"
import type { RequestStore } from "../../../hamur/src/server/context.ts"
import { createOpenAPI, getOpenAPIDocument } from "../../../hamur/src/server/openapi.ts"
import type { LazyServerRoute } from "../../../hamur/src/server/routes.ts"
import { setTenantResolver } from "../../../hamur/src/server/tenant-source.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../../hamur/src/server/storage/index.ts"
import { siteBase } from "../../../hamur/src/shared/site.ts"
import { mockAuthTemplates } from "../../../auth/test/oauth.ts"
import { openFsDriver } from "../../../blob/src/drivers/fs.ts"
import { createBlobStore } from "../../../blob/src/runtime/store.ts"
import { queryStore } from "../../../content/src/runtime/query.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate } from "../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import { png } from "../../../../tests/utils/png.ts"
import { useCmsPolicies } from "../../../../tests/utils/cms-policies.ts"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"
import { writeFolder } from "../../tests/markdown-folder.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { setupOpenAPI } from "../build/openapi.ts"
import { answerAdminApi, answerRefusal } from "./admin/api.ts"
import type { AdminDeps } from "./admin/types.ts"
import { createCollection, createCollectionReader } from "./collections.ts"
import { asksDrafts, createEntriesApi, type EntriesApiOptions } from "./entries-api.ts"
import { createEntryStore } from "./entries.ts"
import { exportFile, exportName, runExport } from "./export.ts"
import { createMediaApi } from "./media-api.ts"
import { createMediaReader } from "./media-reader.ts"
import { createMediaUrls } from "./media-url.ts"
import type { MixedFiles } from "./mixed-files.ts"
import { announceEntry } from "./publish.ts"

let db: Database
mockAuthTemplates()
mock.module("#hamur/auth/options", () => ({ session: {} }))
mock.module("#hamur/auth/single-use", () => ({ singleUse: { preset: "bun" } }))
mock.module("#hamur/auth/atproto", () => ({ routes: [], hostFetch: undefined }))
mock.module("#hamur/auth/email", () => ({ email: undefined, siteUrl: null, templates: [], loadMail: undefined }))
mock.module("#hamur/auth/webauthn", () => ({ webauthn: { used: false, listedHosts: false } }))
mock.module("#hamur/auth/access-tokens", () => ({
  accessTokens: {
    loadDb: async () => ({ useDatabase: () => db }),
    loadUser: async () => ({ default: async (id: string) => ({ id }) }),
  },
}))
let contentApi: (event: HamurEvent) => Promise<Response>
mock.module("./site-content.ts", () => ({ contentApi: (event: HamurEvent) => contentApi(event) }))
const { createAccessToken, replaceUserSession, revokeAccessToken } = await import("@hamur/auth/server")
const { requireAccessToken } = await import("@hamur/auth/middleware")
const { requestUser } = await import("./admin/session-user.ts")
const { asToken } = await import("./as-token.ts")
const { createContentApi } = await import("./content-api.ts")
const { createEntryWriter } = await import("./entry-writer.ts")
const handlers = await import("./content-routes.ts")

const routes = Object.entries(handlers).map(([name, handler]): LazyServerRoute => {
  const { route, method } = functionInternals(handler as never).options as { route: string; method: string }
  return {
    name,
    path: route,
    method,
    fn: { id: name, name, file: "content-routes.ts", export: name, raw: true },
    handler: async () => ({ default: handler }),
  } as unknown as LazyServerRoute
})

const titled: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      typeof (value as { title?: unknown }).title === "string"
        ? { value }
        : { issues: [{ message: "Expected a string", path: [{ key: "title" }] }] },
  },
}

const FILES = ["one", "two", "three"].map((id) => ({
  id,
  collection: "docs",
  path: `/docs/${id}`,
  title: `File ${id}`,
  stem: id,
  extension: "md",
})) as unknown as ContentEntry[]
const files: MixedFiles = { collections: ["docs"], files: async (name) => (name === "docs" ? FILES : []) }

const store: EntriesApiOptions["store"] = {
  collections: {
    posts: { type: "page", expose: true, store: "db", order: ["title", "DESC"] },
    secret: { type: "data", expose: false, store: "db" },
    docs: { type: "page", expose: true, mixed: true },
  },
  entries: async ({ collection }) => (collection === "docs" ? FILES : []),
}
const app = Object.keys(store.collections)

const PICTURE = png(8, 4)
/** The same picture with a text chunk that names a place. */
const TAGGED = Buffer.concat([
  PICTURE.subarray(0, 33),
  new Uint8Array([0, 0, 0, 8, ...new TextEncoder().encode("tEXt41.0082N"), 0, 0, 0, 0]),
  PICTURE.subarray(33),
])
const blobDir = await mkdtemp(join(tmpdir(), "cms-content-api-"))
const blobDriver = openFsDriver({ driver: "fs", base: blobDir }, () => undefined)
const blobs = createBlobStore(async () => blobDriver)
const urls = createMediaUrls("/")
afterAll(() => rm(blobDir, { recursive: true, force: true }))
const form = {
  type: "object",
  properties: { title: { type: "string" }, intro: { type: "array", "x-hamur-cms": "markdown" } },
}
/** A callout, whose `propsSchema` takes the type "tip" only. */
const tips: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      (value as { type?: unknown }).type === "tip"
        ? { value }
        : { issues: [{ message: 'Expected "tip"', path: ["type"] }] },
  },
}
/** The fields a visitor reads in an entry of a page collection beside what its row holds, for a title and an empty body. */
const pageFields = (id: string, title: string) => ({
  stem: id,
  extension: "",
  draft: false,
  navigation: true,
  seo: { title },
  headings: [],
  toc: [],
  readingTime: 1,
  body: ["root", {}],
})
/** The documents a save refuses, with the message and the place of the issue. */
const REFUSED = [
  [
    { data: { title: "T" }, body: ["root", {}, ["callout", { type: "note" }]] },
    'block "Callout" at body.children[0]: type: Expected "tip"',
    ["body", "children", 0, "props", "type"],
  ],
  [
    { data: { title: "T", intro: ["root", {}, ["callout", {}]] } },
    'block "Callout" at intro.children[0]: type: Expected "tip"',
    ["intro", "children", 0, "props", "type"],
  ],
  [
    { data: { title: "T", intro: "text" } },
    'posts/a: intro: Expected a Markdown AST, ["root", {}, ...children] (got "text")',
    ["intro"],
  ],
] as const

const deps: AdminDeps = {
  admin: {
    path: "/admin",
    baseURL: "/",
    trailingSlash: "ignore",
    assets: { styles: [] },
    collections: [
      { name: "posts", type: "page", schema: form },
      { name: "secret", type: "data", schema: form },
      { name: "docs", type: "page", schema: form },
    ],
  },
  schemas: { posts: titled },
  blocks: { list: [{ name: "callout", schema: {}, props: ["type"] }], schemas: { callout: tips } },
  appCollections: app,
  db: () => db,
  user: requestUser,
  tenant: (event) => new URL(event.request.url).hostname.split(".")[0]!,
  site: () => ({ name: "Site" }),
  login: "/login",
  announce: async () => {},
  mixed: { ...files, maxRows: 100 },
  media: () => ({ store: blobs, limits: {}, urls, uploadURL: async ({ id }) => `/up/${id}` }),
}

const policies = (own?: Record<string, string>) =>
  useCmsPolicies({ database: () => db, user: requestUser, tenant: deps.tenant, files }, own)

/** The app at `https://a.test` and `https://b.test` with the routes of `/api/_cms/`. */
function serve(maxValues?: number, routeRules: Record<string, unknown> = {}, takesTokens = true) {
  const collections = createCollectionReader(() => db, app)
  contentApi = createContentApi({
    deps,
    collections,
    visitor: createEntriesApi({
      store,
      collections,
      baseURL: "/",
      media: createMediaApi(createMediaReader({ database: () => db, urls: () => urls })),
    }),
    asToken: takesTokens ? asToken : undefined,
    baseURL: "/",
    orderOf: (name) => store.collections[name]?.order,
    maxValues: () => maxValues,
  })
  const json = (run: (event: HamurEvent) => Promise<unknown>) =>
    defineMiddleware(async ({ event }) => Response.json((await run(event)) ?? null))
  const write = async (event: HamurEvent) => {
    const { call, args } = (await event.request.json()) as { call: "create"; args: [never] }
    return createEntryWriter(event, "posts", deps)[call](...args)
  }
  /** Changes of one request in turn, with `status` another editor's and with `role` a new role of every member between them; each answers its result or its refusal. */
  const writes = async (event: HamurEvent) => {
    const steps = (await event.request.json()) as Array<
      { call: "create"; args: [never] } | { status: string } | { role: string }
    >
    const answers: unknown[] = []
    for (const step of steps)
      if ("status" in step)
        await db.run`update cms_entries set status = ${step.status}, version = version + 1 where tenant_id = 'a'`
      else if ("role" in step) await db.run`update cms_memberships set role = ${step.role} where tenant_id = 'a'`
      else
        answers.push(
          await createEntryWriter(event, "posts", deps)
            [step.call](...step.args)
            .catch((error: { status: number; message: string }) => [error.status, error.message]),
        )
    return answers
  }
  /** The titles of `docs` a visitor reads in one request: before its changes of the file entry `one`, and after each. */
  const readBack = async (event: HamurEvent) => {
    const docs = createEntryWriter(event, "docs", deps)
    const title = async () =>
      ((await queryStore(store, "docs", {}, event)) as Array<{ id: string; title: string }>).find(
        ({ id }) => id === "one",
      )?.title
    const seen = [await title()]
    const { version } = await docs.update("one", { version: 0, data: { title: "Edited" } })
    await docs.publish("one", { version })
    seen.push(await title())
    await docs.unpublish("one", { version: version + 1 })
    seen.push(await title())
    await docs.delete("one", { version: version + 2 })
    return [...seen, (await title()) ?? null]
  }
  /** What changes of `posts/a` with an invalid date in them throw. */
  const invalidDates = async (event: HamurEvent) => {
    const posts = createEntryWriter(event, "posts", deps)
    const bad = new Date(Number.NaN)
    const calls: Array<() => Promise<unknown>> = [
      () => posts.publish("a", { version: 1, until: bad }),
      () => posts.publish("a", { version: 1, at: bad }),
      () => posts.update("a", { version: 1, data: { title: "X", startsAt: bad } }),
      () => posts.create({ id: "new", data: { title: "X", days: [{ at: new Date() }, { at: bad }] } }),
    ]
    const thrown: string[] = []
    for (const run of calls) thrown.push(await run().then(() => "resolved", String))
    return thrown
  }
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    runtime: { name: "bun" },
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    site: siteBase(
      {
        url: "https://base.test",
        tenants: ["a", "b"].map((id) => ({ id, hosts: [`${id}.test`], url: `https://${id}.test` })),
      },
      "production",
    ),
    siteEnv: {},
    routeRules,
    server: { logLevel: "silent", maxBodySize: 2_000 },
    openapi: createOpenAPI(),
    serverRoutes: routes,
    serverRoot: [
      {
        door: ".hamur/cms/server/door.ts",
        kind: "module",
        server: {
          middleware: [
            defineMiddleware(({ event }) => void (asksDrafts(event, "/") && bypassCache(event))),
            {
              route: "/login",
              handler: json((event) =>
                replaceUserSession(event, { user: { id: event.url.searchParams.get("user") } } as never),
              ),
            },
            {
              route: "/token",
              handler: json((event) =>
                createAccessToken(event, { name: "t", scopes: event.url.searchParams.getAll("scope") }),
              ),
            },
            { route: "/revoke", handler: json((event) => revokeAccessToken(event, event.url.searchParams.get("id")!)) },
            {
              route: "/admin/**",
              handler: defineMiddleware(({ event }) =>
                asToken(event, () => answerAdminApi(event, deps)).catch(answerRefusal),
              ),
            },
            { route: "/draft", handler: json(async (event) => useDraftMode(event).enable()) },
            { route: "/write", handler: json(write) },
            { route: "/writes", handler: json(writes) },
            { route: "/read-back", handler: json(readBack) },
            { route: "/invalid-dates", handler: json(invalidDates) },
            { route: "/token-write", handler: requireAccessToken },
            { route: "/token-write", handler: json(write) },
          ],
        },
      },
    ],
  } as unknown as Parameters<typeof createAppHandler>[0])
  return handler.fetch
}

let fetchApp: ReturnType<typeof serve>

type Init = { method?: string; json?: unknown; headers?: Record<string, string> }
const call = (path: string, { json, headers, ...init }: Init = {}, host = "a.test") =>
  fetchApp(
    new Request(`https://${host}${path}`, {
      ...init,
      headers: {
        accept: "application/json",
        ...(json === undefined ? {} : { "content-type": "application/json" }),
        ...headers,
      },
      ...(json === undefined ? {} : { body: JSON.stringify(json) }),
    }),
  )
const read = async (answer: Promise<Response>) => {
  const response = await answer
  return [response.status, await response.json()]
}

type Headers_ = Record<string, string>
async function session(user: string, host = "a.test"): Promise<Headers_> {
  const answer = await call(`/login?user=${user}`, {}, host)
  const cookie = answer.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ")
  return { cookie }
}
async function token(user: string, scopes: string[] = [], host = "a.test"): Promise<Headers_ & { id: string }> {
  const query = scopes.map((scope) => `scope=${scope}`).join("&")
  const made = await call(`/token?${query}`, { headers: await session(user, host) }, host)
  const { id, token: text } = (await made.json()) as { id: string; token: string }
  return { authorization: `Bearer ${text}`, id }
}
const DOORS = { token, session }

const failed = (problem: string) => new Error(problem)

/** The site at `host` as an import calls it, with a token of `user`; the uploads go to the blob store, which its files are read from. */
async function siteFor(user: string, scopes: string[], host = "a.test") {
  const { authorization } = await token(user, scopes, host)
  const tenant = host.split(".")[0]!
  return createSite({
    url: `https://${host}`,
    adminPath: "/admin",
    token: authorization!.slice("Bearer ".length),
    fail: failed,
    send: async (url, init) => {
      const upload = /\/up\/(.+)$/.exec(url)?.[1]
      if (upload !== undefined) {
        await blobs.put(`${tenant}/.media/${upload}`, await new Response(init.body).bytes())
        return new Response(null, { status: 204 })
      }
      const file = /\/_hamur\/cms\/media\/([0-9a-f-]{36})/.exec(url)?.[1]
      if (file === undefined) return fetchApp(new Request(url, init))
      const [blob] = (await blobs.list({ prefix: `${tenant}/.media/${file}` })).blobs
      return blobs.serve({ request: new Request(url) } as HamurEvent, blob!.pathname)
    },
  })
}

const OLD = new Date(Date.UTC(2026, 0, 1))
const LATER = new Date(Date.now() + 86_400_000)

async function insert(id: string, fields: Record<string, string | number | Date | null> = {}, tenant = "a") {
  const row = {
    collection: "posts",
    status: "draft",
    author: "ada",
    title: id,
    published_at: null,
    trashed_at: null,
    hidden: 0,
    ...fields,
  }
  const data = JSON.stringify({ title: row.title })
  const path = `/${row.collection}/${id}`
  if (db.dialect === "postgres")
    await db.run`insert into cms_entries (tenant_id, id, collection, path, status, data, author, published_at, trashed_at, hidden, created_at, updated_at)
      values (${tenant}, ${id}, ${row.collection}, ${path}, ${row.status}, cast(cast(${data} as text) as jsonb), ${row.author}, ${row.published_at}, ${row.trashed_at}, ${row.hidden}, ${OLD}, ${OLD})`
  else
    await db.run`insert into cms_entries (tenant_id, id, collection, path, status, data, author, published_at, trashed_at, hidden, created_at, updated_at)
      values (${tenant}, ${id}, ${row.collection}, ${path}, ${row.status}, ${data}, ${row.author}, ${row.published_at}, ${row.trashed_at}, ${row.hidden}, ${OLD}, ${OLD})`
}

async function migrationsOf(dialect: Dialect) {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

const FORBIDDEN = [403, { message: "Forbidden" }]
const UNAUTHORIZED = [401, { message: "Unauthorized" }]
const NOT_A_MEMBER = [403, { message: "You are not a member of this site." }]
const changed = (from: number, now: number) => [
  409,
  { message: `This entry changed since you opened it (version ${from}, now ${now}). Reload to see the changes.` },
]
const noEntry = (id: string, collection = "posts") => [
  404,
  { message: `no entry "${id}" in collection "${collection}" on this site` },
]

const before = process.env.HAMUR_KEY
beforeAll(() => {
  process.env.HAMUR_KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
  mountStorage("session", memoryDriver())
})
afterAll(async () => {
  if (before === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = before
  setAuthz(undefined)
  setTenantResolver(undefined)
  setDbStore(undefined as never)
  await unmountStorage("session")
  await unmountStorage("cache")
})

function suite(
  name: string,
  dialect: Dialect,
  open: () => Connector | Promise<Connector>,
  { skip, maxValues }: { skip?: string | undefined; maxValues?: number } = {},
) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      const migrations = await migrationsOf(dialect)
      // D1 applies no migration at run time.
      if (maxValues === undefined) await migrate(db, migrations)
      else for (const { sql } of migrations) await db.exec(sql)
      const key = dialect === "mysql" ? "varchar(64)" : "text"
      await db.exec(
        `create table access_tokens (id ${key} primary key, user_id text not null, name text not null, token_hash text not null, scopes text not null, expires_at text, last_used_at text, created_at text not null, tenant_id text)`,
      )
    })
    afterAll(() => db.close())
    beforeEach(async () => {
      mountStorage("cache", memoryDriver())
      for (const table of [
        "cms_entries",
        "cms_revisions",
        "cms_deletes",
        "cms_audit",
        "cms_collections",
        "cms_media",
        "cms_media_uploads",
        "cms_media_usage",
        "cms_usage",
        "cms_memberships",
        "access_tokens",
      ])
        await db.exec(`delete from ${table}`)
      const now = new Date()
      await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${now}), ('a', 'bob', 'editor', ${now}), ('a', 'cy', 'author', ${now}), ('a', 'dee', 'contributor', ${now}), ('b', 'grace', 'admin', ${now}), ('b', 'ada', 'contributor', ${now})`
      setDbStore(
        createEntryStore({
          database: () => db,
          app: store.collections,
          ...(maxValues === undefined ? {} : { maxValues }),
        }),
      )
      await policies()
      fetchApp = serve(maxValues)
    })

    for (const [door, as] of Object.entries(DOORS))
      describe(`the writes with a ${door}`, () => {
        const write = async (user: string, method: string, path: string, json: unknown) =>
          read(call(`/api/_cms/${path}`, { method, json, headers: await as(user) }))

        test("an upload is reserved, completed and cancelled by its user, and no other change of a file is answered below media", async () => {
          const picture = { name: "cat.png", type: "image/png", bytes: TAGGED.length }
          const none = (id: string) => [404, { message: `no file "${id}" in the media library of this site` }]
          const reserve = async () => {
            const [status, made] = (await write("cy", "POST", "media", picture)) as [
              number,
              { id: string; uploadURL: string },
            ]
            expect([status, made]).toEqual([201, { id: made.id, uploadURL: `/up/${made.id}` }])
            return made.id
          }
          const id = await reserve()
          const sent = door === "token" ? undefined : {}
          const complete = () => write("cy", "POST", `media/${id}/complete`, sent)
          expect(await complete()).toEqual([409, { message: "cat.png has not been uploaded yet" }])
          await blobs.put(`a/.media/${id}`, TAGGED)
          expect(await complete()).toMatchObject([200, { id, name: "cat.png", width: 8, height: 4, version: 1 }])
          const file = { url: `/_hamur/cms/media/${id}.1.png`, alt: "", type: "image/png" }
          expect(await read(call(`/api/_cms/media?id=${id}`))).toMatchObject([200, { [id]: file }])
          expect(await write("cy", "POST", `media/${id}/cancel`, sent)).toEqual(none(id))
          const [stored] = (await blobs.list({ prefix: `a/.media/${id}.` })).blobs
          expect(new Uint8Array(await (await blobs.get(stored!.pathname))!.arrayBuffer())).toEqual(PICTURE)

          const other = await reserve()
          expect(await write("bob", "POST", `media/${other}/cancel`, sent)).toEqual(none(other))
          expect(await write("cy", "POST", `media/${other}/cancel`, sent)).toEqual([200, { id: other }])
          expect(await write("cy", "POST", `media/${other}/complete`, sent)).toEqual(none(other))
          expect(await write("cy", "POST", "media", { ...picture, type: "image/svg+xml" })).toEqual([
            415,
            { message: "image/svg+xml files are not accepted; add the type in settings" },
          ])
          expect(await write("grace", "POST", "media", picture)).toEqual(NOT_A_MEMBER)

          const missing = [404, { message: "Not Found" }]
          for (const [method, path] of [
            ["PATCH", `media/${id}`],
            ["DELETE", `media/${id}`],
            ["POST", `media/${id}/publish`],
          ] as const)
            expect([path, await write("ada", method, path, { alt: "x" })]).toEqual([path, missing])
          expect((await write("ada", "POST", `media/${id}/replace`, {}))[0]).toBe(405)
          expect(await read(call("/api/_cms/media?drafts=1", { headers: await as("ada") }))).toEqual([
            400,
            { message: 'the media library has no parameter "drafts"; it takes id' },
          ])

          const body = ["root", {}, ["img", { src: `/_hamur/cms/media/${id}`, alt: "" }]]
          expect((await write("cy", "POST", "posts", { id: "pic", data: { title: "Pic" }, body }))[0]).toBe(201)
          expect(await read(call("/api/_cms/posts/pic?drafts=1", { headers: await as("cy") }))).toMatchObject([
            200,
            { entry: { body } },
          ])
        })

        test("a create, a save, a publish, an unpublish, the trash and the purge, each with its answer, audited as the user", async () => {
          const data = { title: "Hello" }
          expect(await write("cy", "POST", "posts", { id: "a", path: "/a", data })).toEqual([
            201,
            { id: "a", version: 1 },
          ])
          expect(
            await write("cy", "PATCH", "posts/a", { version: 1, data: { title: "Hi" }, body: ["root", {}] }),
          ).toEqual([200, { version: 2 }])
          expect(await write("bob", "POST", "posts/a/publish", { version: 2 })).toEqual([
            200,
            { version: 3, status: "published" },
          ])
          expect(await read(call("/api/_cms/posts/a"))).toEqual([
            200,
            { id: "a", collection: "posts", path: "/a", locale: "", title: "Hi", ...pageFields("a", "Hi") },
          ])
          expect(await write("bob", "POST", "posts/a/unpublish", { version: 3 })).toEqual([
            200,
            { version: 4, status: "draft" },
          ])
          const at = LATER.toISOString()
          expect(await write("bob", "POST", "posts/a/publish", { version: 4, at, until: null })).toEqual([
            200,
            { version: 5, status: "scheduled" },
          ])
          expect(await write("ada", "DELETE", "posts/a?purge=1", { version: 5 })).toEqual([
            409,
            { message: "posts/a is not in the trash; trash it first" },
          ])
          expect(await write("ada", "DELETE", "posts/a", { version: 5 })).toEqual([200, { version: 6 }])
          expect(await write("ada", "DELETE", "posts/a?purge=yes", { version: 6 })).toEqual([
            400,
            { message: 'purge must be 1 (got "yes")' },
          ])
          expect(await write("ada", "DELETE", "posts/a?purge=1", { version: 6 })).toEqual([200, { id: "a" }])
          expect(await db.sql`select id from cms_entries`).toEqual([])
          const audit = await db.sql<{
            user_id: string
            action: string
          }>`select user_id, action from cms_audit order by version, at`
          expect(audit.map(({ user_id, action }) => `${user_id} ${action}`)).toEqual([
            "cy create",
            "cy update",
            "bob publish",
            "bob unpublish",
            "bob schedule",
            "ada trash",
            "ada delete",
          ])
        })

        test("a review is asked, sent back and approved, and the dates of an entry move, as the user", async () => {
          const review = { version: 1, review: "requested" }
          expect((await write("dee", "POST", "posts", { id: "r", data: { title: "R" } }))[0]).toBe(201)
          expect(await write("cy", "POST", "posts/r/review", review)).toEqual(FORBIDDEN)
          expect(await write("dee", "POST", "posts/r/review", review)).toEqual([
            200,
            { version: 2, review: "requested" },
          ])
          const changes = { version: 2, review: "changes", note: "Shorter" }
          expect(await write("dee", "POST", "posts/r/review", changes)).toEqual(FORBIDDEN)
          expect(await write("bob", "POST", "posts/r/review", changes)).toEqual([
            200,
            { version: 3, review: "changes" },
          ])
          expect((await write("bob", "POST", "posts/r/publish", { version: 3, at: LATER.toISOString() }))[0]).toBe(200)
          const until = new Date(LATER.getTime() + 60_000).toISOString()
          expect(await write("dee", "POST", "posts/r/schedule", { version: 4, until })).toEqual(FORBIDDEN)
          expect(await write("bob", "POST", "posts/r/schedule", { version: 4, until })).toEqual([
            200,
            { version: 5, status: "scheduled" },
          ])
          const audit = await db.sql<{
            user_id: string
            action: string
          }>`select user_id, action from cms_audit order by version, at`
          expect(audit.map(({ user_id, action }) => `${user_id} ${action}`)).toEqual([
            "dee create",
            "dee review",
            "bob changes",
            "bob schedule",
            "bob reschedule",
          ])
        })

        test("a restore takes an entry out of the trash in the status it had, as the user", async () => {
          const statuses = { draft: null, scheduled: LATER, published: OLD, archived: OLD }
          for (const [status, published_at] of Object.entries(statuses)) {
            await insert(status, { status, published_at })
            expect(await write("bob", "DELETE", `posts/${status}`, { version: 1 })).toEqual([200, { version: 2 }])
            expect((await call(`/api/_cms/posts/${status}`)).status).toBe(404)
            expect(await write("bob", "POST", `posts/${status}/restore`, { version: 2 })).toEqual([
              200,
              { version: 3, status },
            ])
            expect((await call(`/api/_cms/posts/${status}`)).status).toBe(status === "published" ? 200 : 404)
          }
          const audit = await db.sql<{
            user_id: string
            action: string
          }>`select user_id, action from cms_audit where entry_id = 'draft' order by version`
          expect(audit.map(({ user_id, action }) => `${user_id} ${action}`)).toEqual(["bob trash", "bob restore"])
        })

        test("a restore is refused at another version, out of the trash, for a hidden file entry and without the right", async () => {
          await insert("a", { trashed_at: OLD })
          await insert("own", { author: "dee", trashed_at: OLD })
          await insert("public", { author: "dee", status: "published", published_at: OLD, trashed_at: OLD })
          const restore = (user: string, path: string, version: number) =>
            write(user, "POST", `${path}/restore`, { version })
          expect(await restore("ada", "posts/a", 4)).toEqual(changed(4, 1))
          expect((await restore("ada", "posts/a", 1))[0]).toBe(200)
          expect(await restore("ada", "posts/a", 1)).toEqual(changed(1, 2))
          expect(await restore("ada", "posts/a", 2)).toEqual([409, { message: "posts/a is not in the trash" }])
          expect(await restore("ada", "posts/nope", 1)).toEqual([404, { message: "posts/nope does not exist" }])
          expect(await write("ada", "DELETE", "docs/two", { version: 0 })).toEqual([200, { version: 1 }])
          expect(await restore("ada", "docs/two", 1)).toEqual([409, { message: "docs/two is not in the trash" }])
          expect(await restore("dee", "posts/public", 1)).toEqual(FORBIDDEN)
          expect(await restore("dee", "posts/own", 1)).toEqual([200, { version: 2, status: "draft" }])
          expect(await restore("zoe", "posts/public", 1)).toEqual(NOT_A_MEMBER)
          const answer = call("/api/_cms/posts/public/restore", { method: "POST", json: { version: 1 } })
          expect(await read(answer)).toEqual(UNAUTHORIZED)
        })

        test("a document the admin refuses is refused in a create and a save, and nothing is written", async () => {
          for (const [sent, message, path] of REFUSED)
            expect(await write("ada", "POST", "posts", { id: "a", ...sent })).toMatchObject([
              422,
              { message, issues: [{ path }] },
            ])
          expect(await db.sql`select id from cms_entries`).toEqual([])
          await insert("a")
          for (const [sent, message, path] of REFUSED)
            expect(await write("ada", "PATCH", "posts/a", { version: 1, ...sent })).toMatchObject([
              422,
              { message, issues: [{ path }] },
            ])
          const body = ["root", {}, ["callout", { type: "tip" }]]
          expect(await write("ada", "PATCH", "posts/a", { version: 1, body })).toEqual([200, { version: 2 }])
        })

        test("400, 404, 409, 413, 415 and 422 of a write", async () => {
          await insert("a")
          const headers = await as("ada")
          expect(await write("ada", "POST", "posts", { data: {} })).toEqual([
            422,
            {
              message: expect.stringMatching(/^posts\/[0-9a-f-]{36}: title: Expected a string$/),
              issues: [{ message: "Expected a string", path: ["title"] }],
            },
          ])
          expect(await write("ada", "PATCH", "posts/a", { version: 1, data: {} })).toEqual([
            422,
            {
              message: "posts/a: title: Expected a string",
              issues: [{ message: "Expected a string", path: ["title"] }],
            },
          ])
          expect(await write("ada", "POST", "posts", { id: "a", data: { title: "A" } })).toEqual([
            409,
            { message: "posts/a exists already" },
          ])
          expect(await write("ada", "POST", "posts", { id: "b", path: "/posts/a", data: { title: "B" } })).toEqual([
            409,
            { message: "/posts/a is the path of another entry" },
          ])
          expect(await write("ada", "PATCH", "posts/a", { version: 4, data: { title: "A" } })).toEqual(changed(4, 1))
          expect(await write("ada", "PATCH", "posts/a", {})).toEqual([
            400,
            { message: "version must be the version of the entry you opened, an integer (got undefined)" },
          ])
          expect(await write("ada", "POST", "posts", [])).toEqual([400, { message: "The body must be a JSON object" }])
          expect(await write("ada", "POST", "nope", { data: {} })).toEqual([
            404,
            { message: 'no collection "nope" on this site' },
          ])
          expect(await write("ada", "PATCH", "posts/nope", { version: 1, data: { title: "A" } })).toEqual([
            404,
            { message: "posts/nope does not exist" },
          ])
          const big = { id: "big", data: { title: "x".repeat(3_000) } }
          expect((await write("ada", "POST", "posts", big))[0]).toBe(413)
          for (const type of ["text/plain", "application/x-www-form-urlencoded"]) {
            const answer = call("/api/_cms/posts", {
              method: "POST",
              json: {},
              headers: { ...headers, "content-type": type },
            })
            expect(await read(answer)).toEqual([415, { message: "CMS writes take application/json" }])
          }
          for (const [method, path] of [
            ["POST", "posts/a/archive"],
            ["PUT", "posts/a"],
            ["DELETE", "posts"],
          ] as const) {
            const { status } = await call(`/api/_cms/${path}`, { method, json: { version: 1 }, headers })
            expect([method, path, [404, 405].includes(status)]).toEqual([method, path, true])
          }
        })

        test("a member has the rights of its role on that site, and someone who is no member none", async () => {
          await insert("theirs")
          expect(await write("dee", "PATCH", "posts/theirs", { version: 1, data: { title: "X" } })).toEqual(FORBIDDEN)
          expect(await write("dee", "POST", "posts", { id: "mine", data: { title: "X" } })).toEqual([
            201,
            { id: "mine", version: 1 },
          ])
          expect(await write("dee", "POST", "posts/mine/publish", { version: 1 })).toEqual(FORBIDDEN)
          expect(await write("zoe", "POST", "posts", { data: { title: "X" } })).toEqual(NOT_A_MEMBER)
          expect(await read(call("/api/_cms/posts", { method: "POST", json: { data: { title: "X" } } }))).toEqual(
            UNAUTHORIZED,
          )
          const headers = await as("bob")
          const publish = (version: number) =>
            read(call("/api/_cms/posts/mine/publish", { method: "POST", json: { version }, headers }))
          await db.run`update cms_memberships set role = 'contributor' where tenant_id = 'a' and user_id = 'bob'`
          expect(await publish(1)).toEqual(FORBIDDEN)
          await db.run`delete from cms_memberships where tenant_id = 'a' and user_id = 'bob'`
          expect(await publish(1)).toEqual(NOT_A_MEMBER)
        })

        test("a token or a session of another site is refused, and the site's own reaches its own rows alone", async () => {
          await insert("a")
          await insert("theirs", { author: "grace" }, "b")
          const headers = await as("ada")
          const other = (path: string, init?: Init) => read(call(path, { ...init, headers }, "b.test"))
          const message = door === "token" ? "This token is not valid for this site" : "Unauthorized"
          expect(await other("/api/_cms/posts?drafts=1")).toEqual([401, { message }])
          expect(await other("/api/_cms/posts", { method: "POST", json: { data: { title: "X" } } })).toEqual([
            401,
            { message },
          ])
          expect(await other("/api/_cms/posts/theirs", { method: "DELETE", json: { version: 1 } })).toEqual([
            401,
            { message },
          ])
          expect(await write("ada", "PATCH", "posts/theirs", { version: 1, data: { title: "X" } })).toEqual([
            404,
            { message: "posts/theirs does not exist" },
          ])
          expect(await read(call("/api/_cms/posts/theirs?drafts=1", { headers }))).toEqual(noEntry("theirs"))
          const onB = await (door === "token" ? token("ada", [], "b.test") : session("ada", "b.test"))
          const update = { method: "PATCH", json: { version: 1, data: { title: "X" } }, headers: onB }
          expect(await read(call("/api/_cms/posts/theirs", update, "b.test"))).toEqual(FORBIDDEN)
          expect((await read(call("/api/_cms/posts?drafts=1", { headers: onB }, "b.test")))[0]).toBe(200)
          expect(
            Number(
              (await db.first<{ version: unknown }>`select version from cms_entries where tenant_id = 'b'`)!.version,
            ),
          ).toBe(1)
        })

        test("?drafts=1 answers the latest rows with their status and version, one and a list", async () => {
          await insert("draft")
          await insert("due", { status: "scheduled", published_at: LATER })
          await insert("guide/intro")
          await insert("hidden", { hidden: 1 })
          await insert("live", { status: "published", published_at: OLD })
          await insert("trashed", { trashed_at: OLD })
          const headers = await as("ada")
          const drafts = (path: string) => read(call(`/api/_cms/${path}`, { headers }))
          const of = (id: string, status: string, publishedAt?: Date) => ({
            entry: { id, collection: "posts", path: `/posts/${id}`, locale: "", title: id },
            status,
            version: 1,
            ...(publishedAt ? { publishedAt: publishedAt.toISOString() } : {}),
          })
          const all = [
            of("live", "published", OLD),
            of("guide/intro", "draft"),
            of("due", "scheduled", LATER),
            of("draft", "draft"),
          ]
          expect(await drafts("posts?drafts=1")).toEqual([200, all])
          expect(await drafts("posts?drafts=1&limit=1&skip=1")).toEqual([200, [all[1]]])
          expect(await drafts("posts?drafts=1&limit=500&order=id&where[title][LIKE]=d%25")).toEqual([
            200,
            [all[3], all[2]],
          ])
          expect(await drafts("posts/due?drafts=1")).toEqual([200, all[2]])
          expect(await drafts("posts/guide%2Fintro?drafts=1")).toEqual([200, all[1]])
          for (const id of ["hidden", "trashed", "nope"])
            expect(await drafts(`posts/${id}?drafts=1`)).toEqual(noEntry(id))
          expect(await drafts("nope?drafts=1")).toEqual([404, { message: 'no collection "nope" on this site' }])
          expect(await drafts("posts?drafts=1&where[status]=draft")).toEqual([
            400,
            { message: 'queryCollection("posts"): "status" is not a field of the collection' },
          ])
          expect(await drafts("posts?drafts=1&page=2")).toEqual([
            400,
            {
              message:
                'unknown query parameter "page"; use where[field], where[field][operator], order, limit and skip',
            },
          ])
          const [live] = all
          expect((await read(call("/api/_cms/posts")))[1]).toEqual([{ ...live!.entry, ...pageFields("live", "live") }])
        })

        test("?drafts=1 reads what the writes change: files under rows, a collection that is not exposed, one the site made", async () => {
          await insert("one", { collection: "docs", title: "Edited" })
          await insert("own", { collection: "docs", title: "Own" })
          await insert("two", { collection: "docs", hidden: 1 })
          await insert("s", { collection: "secret" })
          await createCollection({ db, tenant: "a", user: "ada", app }, "events", {
            type: "data",
            singleton: false,
            schema: form,
          })
          await insert("fair", { collection: "events" })
          const headers = await as("ada")
          const drafts = async (path: string) => (await read(call(`/api/_cms/${path}`, { headers })))[1]
          const summary = async (path: string) =>
            (
              (await drafts(path)) as Array<{ entry: { id: string; title: string }; status: string; version: number }>
            ).map(({ entry, status, version }) => [entry.id, entry.title, status, version])
          const [one, three, own] = [
            ["one", "Edited", "draft", 1],
            ["three", "File three", "published", 0],
            ["own", "Own", "draft", 1],
          ]
          expect(await summary("docs?drafts=1")).toEqual([one, three, own] as never)
          expect(await summary("docs?drafts=1&order=title:desc&skip=1&limit=1")).toEqual([three] as never)
          expect(await drafts("docs/three?drafts=1")).toEqual({
            entry: FILES[2] as never,
            status: "published",
            version: 0,
          })
          expect(await drafts("docs/one?drafts=1")).toMatchObject({
            entry: { title: "Edited", stem: "one" },
            version: 1,
          })
          expect(await drafts("docs/two?drafts=1")).toEqual(noEntry("two", "docs")[1])
          expect(await read(call("/api/_cms/docs?where[draft]=true"))).toEqual([200, []])
          expect(await drafts("docs?drafts=1&where[draft]=true")).toEqual([])
          const entries = (await read(call("/api/_cms/docs")))[1] as Array<{ id: string }>
          expect(entries.map(({ id }) => id)).toEqual(["one", "two", "three"])
          expect(await summary("secret?drafts=1")).toEqual([["s", "s", "draft", 1]])
          expect((await call("/api/_cms/secret")).status).toBe(404)
          expect(await summary("events?drafts=1")).toEqual([["fair", "fair", "draft", 1]])
          const save = call("/api/_cms/docs/three", {
            method: "PATCH",
            json: { version: 0, data: { title: "New" } },
            headers,
          })
          expect(await read(save)).toEqual([200, { version: 1 }])
        })

        test("?drafts=1 without the right is the 401, the 403 or the entries it may read, never stored", async () => {
          for (const id of ["a", "closed", "z"]) await insert(id, { status: "published", published_at: OLD })
          await policies({
            "closed.cedar": `@id("closed") forbid (principal is Cms::User, action == Cms::Action::"readDrafts", resource is Cms::Entry)
when { resource.id == "closed" || resource.id == "three" || principal.role == "contributor" };`,
          })
          const asked = async (path: string, headers: Headers_ = {}) => {
            const answer = await call(`/api/_cms/${path}`, { headers })
            expect([path, answer.headers.get("cache-control")]).toEqual([path, "private, no-store"])
            return [answer.status, await answer.json()]
          }
          expect(await asked("posts?drafts=1")).toEqual(UNAUTHORIZED)
          expect(await asked("posts/a?drafts=1")).toEqual(UNAUTHORIZED)
          expect(await asked("posts?drafts=1", await as("zoe"))).toEqual(NOT_A_MEMBER)
          const bob = await as("bob")
          expect(await asked("posts/closed?drafts=1", bob)).toEqual(FORBIDDEN)
          const importer = { headers: await token("bob", ["cms:import"]) }
          expect(await read(call("/admin/api/c/posts/closed", importer))).toEqual(FORBIDDEN)
          expect((await call("/admin/api/c/posts/a", importer)).status).toBe(200)
          const ids = async (path: string, headers: Headers_) =>
            ((await asked(path, headers))[1] as Array<{ entry: { id: string } }>).map(({ entry }) => entry.id)
          expect(await ids("posts?drafts=1&order=id&skip=1&limit=1", bob)).toEqual(["z"])
          expect(await ids("docs?drafts=1", bob)).toEqual(["one", "two"])
          expect(await asked("docs/three?drafts=1", bob)).toEqual(FORBIDDEN)
          expect(await asked("posts?drafts=1", await as("dee"))).toEqual([200, []])
          expect(await asked("docs?drafts=1", await as("dee"))).toEqual([200, []])
          for (const [query, got] of [
            ["yes", '"yes"'],
            ["", '""'],
            ["1&drafts=1", '["1","1"]'],
          ])
            expect(await asked(`posts?drafts=${query}`, bob)).toEqual([
              400,
              { message: `drafts must be 1 (got ${got})` },
            ])
        })

        test("without ?drafts=1 the answer is a visitor's, byte for byte", async () => {
          await insert("draft")
          await insert("live", { status: "published", published_at: OLD })
          const draft = (await call("/draft")).headers.getSetCookie()[0]!.split(";")[0]!
          const headers = await as("ada")
          const inDraft = { ...headers, cookie: [headers.cookie, draft].filter(Boolean).join("; ") }
          const whole = async (path: string, init?: Init, host?: string) => {
            const answer = await call(path, init, host)
            return [answer.status, [...answer.headers].filter(([key]) => key !== "x-request-id"), await answer.text()]
          }
          for (const path of [
            "posts",
            "posts/live",
            "posts/draft",
            "posts?limit=x",
            "nope",
            "docs",
            "posts/live/more",
          ]) {
            const visitor = await whole(`/api/_cms/${path}`)
            expect(await whole(`/api/_cms/${path}`, { headers })).toEqual(visitor)
            const [status, , body] = await whole(`/api/_cms/${path}`, { headers: inDraft })
            expect([status, body]).toEqual([visitor[0], visitor[2]])
            expect(await whole(`/api/_cms/${path}`, { headers: { authorization: "Bearer nope" } })).toEqual(visitor)
          }
          expect(await whole("/api/_cms/posts", { headers }, "b.test")).toEqual(
            await whole("/api/_cms/posts", {}, "b.test"),
          )
        })
      })

    test("a token that is revoked, unknown or malformed is the 401 at once, also beside a session", async () => {
      await insert("a")
      const { id, ...headers } = await token("ada")
      const cookie = await session("ada")
      const asked = async (sent: Headers_) => {
        const answer = await call("/api/_cms/posts?drafts=1", { headers: sent })
        return [answer.status, answer.headers.get("www-authenticate"), answer.headers.get("cache-control")]
      }
      const save = (sent: Headers_) =>
        read(call("/api/_cms/posts/a", { method: "PATCH", json: { version: 1, data: { title: "X" } }, headers: sent }))
      expect((await asked(headers))[0]).toBe(200)
      await call(`/revoke?id=${id}`, { headers: cookie })
      const refused = [401, 'Bearer error="invalid_token"', "private, no-store"]
      for (const authorization of [headers.authorization!, "Bearer nope", "bearer "]) {
        expect((await asked({ ...cookie, authorization }))[0]).toBe(401)
        expect(await save({ ...cookie, authorization })).toEqual(UNAUTHORIZED)
      }
      expect(await asked(headers)).toEqual(refused)
      expect((await asked({ ...cookie, authorization: "Basic abc" }))[0]).toBe(200)
    })

    test("a collection named media that a site made before is told why its entries are not there, and uploads work beside it", async () => {
      const headers = await session("ada")
      const ask = (path: string, method = "GET", json?: unknown) =>
        read(call(`/api/_cms/media${path}`, { method, json, headers }))
      expect((await ask(""))[0]).toBe(400)
      expect((await ask("/a", "PATCH", { version: 1 }))[0]).toBe(404)
      await createCollection({ db, tenant: "a", user: "ada", app }, "files", {
        type: "page",
        singleton: false,
        schema: { type: "object", properties: {} },
      })
      await db.run`update cms_collections set name = 'media' where tenant_id = 'a' and name = 'files'`
      mountStorage("cache", memoryDriver())
      const told = [
        409,
        {
          message:
            'collection "media" of this site is at the address of the media library; make it again under another name',
        },
      ]
      for (const [path, method, json] of [
        ["", "GET"],
        ["?drafts=1", "GET"],
        ["/a?drafts=1", "GET"],
        ["/a", "GET"],
        ["", "POST", { data: { title: "A" } }],
        ["/a", "PATCH", { version: 1, data: {} }],
        ["/a", "DELETE", { version: 1 }],
        ["/a/publish", "POST", { version: 1 }],
      ] as Array<[string, string, unknown?]>)
        expect([method, path, await ask(path, method, json)]).toEqual([method, path, told])
      expect(await ask("?id=x")).toEqual([200, { x: null }])
      expect((await ask("", "POST", { name: "cat.png", type: "image/png", bytes: PICTURE.length }))[0]).toBe(201)
    })

    test("in an app without access tokens a Bearer header is the 401, beside a session too", async () => {
      const headers = { ...(await session("ada")), authorization: (await token("ada")).authorization! }
      fetchApp = serve(maxValues, {}, false)
      expect(await read(call("/api/_cms/posts?drafts=1", { headers }))).toEqual(UNAUTHORIZED)
      const created = call("/api/_cms/posts", { method: "POST", json: { data: { title: "X" } }, headers })
      expect(await read(created)).toEqual(UNAUTHORIZED)
    })

    test("a write of a session from another origin is refused, and a token's needs no origin", async () => {
      const post = async (headers: Headers_) =>
        read(call("/api/_cms/posts", { method: "POST", json: { data: { title: "X" } }, headers }))
      const blocked = [403, { message: "Cross-origin request blocked" }]
      const cookie = await session("ada")
      for (const foreign of [
        { origin: "https://b.test" },
        { origin: "null" },
        { "sec-fetch-site": "same-site" },
      ] as Headers_[]) {
        expect(await post({ ...cookie, ...foreign })).toEqual(blocked)
        expect((await post({ ...(await token("ada")), ...foreign }))[0]).toBe(201)
      }
      expect((await post({ ...cookie, origin: "https://a.test" }))[0]).toBe(201)
      expect(await db.sql`select id from cms_entries`).toHaveLength(4)
    })

    test("the scopes of a token reach every policy as context.scopes, and a session has none", async () => {
      await insert("a")
      await policies({
        "scopes.cedar": `@id("write") forbid (principal, action in [Cms::Action::"update", Cms::Action::"create"], resource)
when { context has scopes && !context.scopes.contains("posts:write") };
@id("read") forbid (principal, action == Cms::Action::"readDrafts", resource)
when { context has scopes && !context.scopes.contains("posts:read") };`,
      })
      const statuses = async (headers: Headers_) => [
        (await call("/api/_cms/posts/a", { method: "PATCH", json: { version: 1 }, headers })).status === 403,
        (await call("/api/_cms/posts", { method: "POST", json: { data: { title: "X" } }, headers })).status === 403,
        (await call("/api/_cms/posts/a?drafts=1", { headers })).status === 403,
        ((await (await call("/api/_cms/posts?drafts=1", { headers })).json()) as unknown[]).length === 0,
        ((await (await call("/api/_cms/docs?drafts=1", { headers })).json()) as unknown[]).length === 0,
      ]
      expect(await statuses(await token("ada"))).toEqual([true, true, true, true, true])
      expect(await statuses(await token("ada", ["posts:read"]))).toEqual([true, true, false, false, false])
      expect(await statuses(await token("ada", ["posts:write"]))).toEqual([false, false, true, true, true])
      expect(await statuses(await session("ada"))).toEqual([false, false, false, false, false])
    })

    test("the policy of the docs keeps a token without its scope from every write", async () => {
      await insert("a")
      const file = join(import.meta.dir, "../../../../apps/web/samples/cms/server/policies/tokens.cedar")
      await policies({ "tokens.cedar": await Bun.file(file).text() })
      const statuses = async (headers: Headers_) => {
        const asked: number[] = []
        for (const [method, path, json] of [
          ["POST", "posts", { id: "new", data: { title: "X" } }],
          ["PATCH", "posts/a", { version: 1, data: { title: "X" } }],
          ["POST", "posts/a/publish", { version: 2 }],
          ["POST", "posts/a/unpublish", { version: 3 }],
          ["POST", "posts/a/publish", { version: 4, at: LATER }],
          ["DELETE", "posts/a", { version: 5 }],
          ["POST", "posts/a/restore", { version: 6 }],
          ["DELETE", "posts/a", { version: 7 }],
          ["DELETE", "posts/a?purge=1", { version: 8 }],
        ] as const)
          asked.push((await call(`/api/_cms/${path}`, { method, json, headers })).status)
        return asked
      }
      const { status } = await call("/api/_cms/posts/a?drafts=1", { headers: await token("ada") })
      expect(status).toBe(200)
      expect(await statuses(await token("ada", ["cms:write"]))).toEqual([201, 200, 200, 200, 200, 200, 200, 200, 200])
      await db.exec("delete from cms_entries")
      await insert("a")
      const refused = await statuses(await token("ada"))
      expect(refused.filter((one) => one !== 403 && one !== 409)).toEqual([])
      expect(refused[0]).toBe(403)
      expect((await db.sql`select id from cms_entries`).length).toBe(1)
    })

    test("cmsEntry makes the same changes with the same checks for the session and for the token a guard read", async () => {
      const run = async (path: string, headers: Headers_, name: string, ...args: unknown[]) =>
        read(call(path, { method: "POST", json: { call: name, args }, headers }))
      const data = { title: "T" }
      for (const [path, as] of [
        ["/write", session],
        ["/token-write", token],
      ] as const) {
        for (const table of ["cms_entries", "cms_revisions", "cms_deletes"]) await db.exec(`delete from ${table}`)
        const ada = await as("ada")
        expect(await run(path, ada, "create", { id: "a", data })).toEqual([200, { id: "a", version: 1 }])
        expect(await run(path, ada, "update", "a", { version: 1, data: { title: "U" } })).toEqual([200, { version: 2 }])
        expect(await run(path, ada, "publish", "a", { version: 2, at: LATER })).toEqual([
          200,
          { version: 3, status: "scheduled" },
        ])
        expect(await run(path, ada, "schedule", "a", { version: 2, until: null })).toMatchObject(changed(2, 3))
        expect(await run(path, ada, "unpublish", "a", { version: 3 })).toEqual([200, { version: 4, status: "draft" }])
        expect(await run(path, ada, "review", "a", { version: 4, review: "later" })).toMatchObject([400, {}])
        expect(await run(path, ada, "update", "a", { version: 1, data })).toMatchObject(changed(1, 4))
        expect(await run(path, ada, "create", { data: {} })).toMatchObject([
          422,
          { data: { issues: [{ message: "Expected a string", path: ["title"] }] } },
        ])
        for (const [sent, message, place] of REFUSED) {
          const refused = [422, { message, data: { issues: [{ path: place }] } }]
          expect(await run(path, ada, "update", "a", { version: 4, ...sent })).toMatchObject(refused)
          const created = await run(path, ada, "create", { id: "new", ...sent })
          expect(created).toMatchObject([422, { message: message.replace("posts/a", "posts/new") }])
        }
        expect(await run(path, ada, "restore", "a", { version: 4 })).toMatchObject([
          409,
          { message: "posts/a is not in the trash" },
        ])
        expect(await run(path, ada, "delete", "a", { version: 4 })).toEqual([200, { version: 5 }])
        expect(await run(path, ada, "restore", "a", { version: 5 })).toEqual([200, { version: 6, status: "draft" }])
        expect(await run(path, ada, "delete", "a", { version: 6 })).toEqual([200, { version: 7 }])
        expect(await run(path, ada, "delete", "a", { version: 7, purge: true })).toEqual([200, null])
        expect(await db.sql`select id from cms_entries`).toEqual([])
        expect(await run(path, await as("zoe"), "create", { data })).toMatchObject(NOT_A_MEMBER)
        expect(await run(path, {}, "create", { data })).toMatchObject(UNAUTHORIZED)
      }
    })

    test("each change of cmsEntry in a request is decided on the entry and the role as they are then", async () => {
      const run = async (user: string, steps: unknown[]) =>
        (await read(call("/writes", { method: "POST", json: steps, headers: await session(user) })))[1]
      const step = (name: string, ...args: unknown[]) => ({ call: name, args })
      const data = { title: "T" }
      await insert("a", { author: "dee" })
      expect(
        await run("dee", [
          step("update", "a", { version: 1, data }),
          { status: "published" },
          step("update", "a", { version: 2, data }),
          step("update", "a", { version: 3, data }),
        ]),
      ).toEqual([{ version: 2 }, [403, "Forbidden"], [403, "Forbidden"]])
      expect(
        await run("bob", [
          step("update", "new", { version: 1, data }),
          step("create", { id: "new", data }),
          step("publish", "new", { version: 1 }),
        ]),
      ).toEqual([[404, "posts/new does not exist"], { id: "new", version: 1 }, { version: 2, status: "published" }])
      expect(
        await run("bob", [
          step("unpublish", "new", { version: 2 }),
          { role: "contributor" },
          step("publish", "new", { version: 3 }),
        ]),
      ).toEqual([{ version: 3, status: "draft" }, [403, "Forbidden"]])
    })

    test("cmsEntry refuses an invalid Date with its place before anything is written", async () => {
      await insert("a")
      expect(await read(call("/invalid-dates", { headers: await session("ada") }))).toEqual([
        200,
        ["until", "at", "data.startsAt", "data.days.1.at"].map((at) => `TypeError: cmsEntry: ${at} is an invalid Date`),
      ])
      const rows = await db.sql<{ id: string; version: unknown }>`select id, version from cms_entries`
      expect(rows.map(({ id, version }) => [id, Number(version)])).toEqual([["a", 1]])
    })

    test("a request reads the published rows of a collection of files as its own changes left them, before any announce", async () => {
      expect(await read(call("/read-back", { headers: await session("ada") }))).toEqual([
        200,
        ["File one", "Edited", "File one", null],
      ])
    })

    test("a write whose tag cannot be expired stands, and its announce expires it", async () => {
      let down = false
      const driver = memoryDriver()
      mountStorage("cache", {
        ...driver,
        increment: (...args) =>
          down ? Promise.reject(new Error("the tag storage is down")) : driver.increment!(...args),
      })
      const headers = await session("ada")
      const change = (method: string, path: string, json: unknown) =>
        read(call(`/api/_cms/docs/${path}`, { method, json, headers }))
      const title = async () => ((await (await call("/api/_cms/docs/one")).json()) as { title: string }).title
      expect(await change("PATCH", "one", { version: 0, data: { title: "Edited" } })).toEqual([200, { version: 1 }])
      expect(await title()).toBe("File one")
      down = true
      const published = [200, { version: 2, status: "published" }]
      expect(await change("POST", "one/publish", { version: 1 })).toEqual(published)
      expect(await title()).toBe("File one")
      down = false
      await announceEntry(db, { tenant: "a", collection: "docs", id: "one", version: 2 })
      expect(await title()).toBe("Edited")
    })

    test("under a caching route rule ?drafts=1 is read for its caller and stored nowhere", async () => {
      fetchApp = serve(maxValues, { "/api/_cms/**": { swr: 60, allowQuery: [] } })
      await insert("draft")
      await insert("live", { status: "published", published_at: OLD })
      const headers = await session("ada")
      const count = async (path: string, sent: Headers_ = {}) =>
        ((await (await call(path, { headers: sent })).json()) as unknown[]).length
      expect(await count("/api/_cms/posts")).toBe(1)
      expect(await count("/api/_cms/posts?drafts=1", headers)).toBe(2)
      expect(await count("/api/_cms/posts?drafts=1", await token("ada"))).toBe(2)
      expect(await count("/api/_cms/posts", headers)).toBe(1)
      expect((await call("/api/_cms/posts?drafts=1")).status).toBe(401)
    })

    describe("an import from WordPress", () => {
      const item = (id: number, name: string, status: string, content = "") => `<item>
        <title>${name}</title><link>https://old.test/2024/${name}/</link><content:encoded>${content}</content:encoded>
        <wp:post_id>${id}</wp:post_id><wp:post_date_gmt>2024-05-01 09:00:00</wp:post_date_gmt>
        <wp:post_name>${name}</wp:post_name><wp:status>${status}</wp:status><wp:post_type>post</wp:post_type></item>`
      const text = `<rss><channel><wp:wxr_version>1.2</wp:wxr_version><wp:base_blog_url>https://old.test</wp:base_blog_url>
        ${item(1, "hello", "publish", '&lt;img src="/wp-content/uploads/2024/05/cat.png" onerror="x()" alt="A cat"&gt;')}
        ${item(2, "secret", "private")}${item(3, "old", "trash")}</channel></rss>`
      const run = async (scopes: string[]) => {
        const lines: string[] = []
        const site = await siteFor("ada", scopes)
        const code = await importWordPress({
          read: () => new Blob([text]).stream(),
          types: new Map(TYPES),
          prefixes: new Map(),
          site,
          send: async () => new Response(TAGGED),
          out: (line) => void lines.push(line),
          failFile: failed,
          failSite: failed,
        })
        return [code, lines.at(-1)]
      }
      beforeEach(async () => {
        for (const table of ["cms_redirects", "cms_redirect_sets"]) await db.exec(`delete from ${table}`)
      })

      test("is written by the writes of an editor, once however often it runs", async () => {
        expect(await run(["cms:import"])).toEqual([0, "imported 3 posts, 0 pages, 1 media"])
        const [file] = await db.sql<{
          id: string
          name: string
          folder: string
          type: string
          bytes: unknown
          alt: string
        }>`select id, name, folder, type, bytes, alt from cms_media`
        expect({ ...file, bytes: Number(file!.bytes) }).toMatchObject({
          folder: "wordpress/old.test/2024/05",
          type: "image/png",
          bytes: PICTURE.length,
          alt: "A cat",
        })
        expect(file!.name).toMatch(/^cat-[0-9a-f]{12}\.png$/)
        const rows = async () =>
          (
            await db.sql<{ path: string; status: string; trashed_at: unknown; body: unknown }>`
              select path, status, trashed_at, body from cms_entries order by id`
          ).map(({ path, status, trashed_at, body }) => [path, status, trashed_at !== null, JSON.stringify(body)])
        const before = await rows()
        expect(before.map((row) => row.slice(0, 3))).toEqual([
          ["/posts/hello", "published", false],
          ["/posts/secret", "draft", false],
          ["/posts/old", "draft", true],
        ])
        expect(before[0]![3]).toContain(`/_hamur/cms/media/${file!.id}`)
        expect(before[0]![3]).not.toContain("onerror")
        expect(await db.sql`select from_path, to_path, source from cms_redirects`).toEqual([
          { from_path: "/2024/hello", to_path: "/posts/hello", source: "manual" },
        ])
        expect(await run(["cms:import"])).toEqual([0, "imported 0 posts, 0 pages, 0 media; skipped 3 (exists)"])
        expect(await rows()).toEqual(before)
        expect(await db.sql`select id from cms_media`).toHaveLength(1)
      })

      test("needs a token with the scope cms:import, which opens nothing else of the admin", async () => {
        for (const scopes of [[], ["cms:export"], ["cms:write"]])
          await expect(run(scopes)).rejects.toThrow(
            'answered 403: An access token asks this of the admin only with the scope "cms:import"',
          )
        const refused = [403, { message: 'An access token asks this of the admin only with the scope "cms:import"' }]
        await insert("a")
        for (const scopes of [[], ["cms:export"], ["cms:write"]])
          expect(await read(call("/admin/api/c/posts/a", { headers: await token("ada", scopes) }))).toEqual(refused)
        const headers = await token("ada", ["cms:import"])
        expect((await call("/admin/api/c/posts/a", { headers })).status).toBe(200)
        const ask = async (method: string, path: string) =>
          (await call(`/admin/api/${path}`, { method, headers, ...(method === "GET" ? {} : { json: {} }) })).status
        expect(await ask("GET", "collections")).toBe(200)
        expect(await ask("GET", "media")).toBe(200)
        expect(await ask("GET", "settings")).toBe(200)
        const webhooks = { method: "PATCH", headers, json: { version: 0, webhooks: [] } }
        expect(await read(call("/admin/api/settings", webhooks))).toEqual([
          403,
          { message: "An access token does not change webhooks; a member does in the admin" },
        ])
        const formsTo = { method: "PATCH", headers, json: { version: 0, formsTo: "eve@b.test" } }
        expect(await read(call("/admin/api/settings", formsTo))).toEqual([
          403,
          { message: "An access token does not change formsTo; a member does in the admin" },
        ])
        for (const [method, path] of [
          ["GET", "c/posts"],
          ["DELETE", "c/posts/a"],
          ["GET", "redirects"],
          ["DELETE", "redirects"],
          ["GET", "menus"],
          ["PATCH", "menus/main"],
          ["DELETE", "collections/events"],
          ["GET", "members"],
          ["POST", "invites"],
          ["PATCH", "media/x"],
          ["DELETE", "media/x"],
          ["GET", "exports"],
          ["GET", "forms/contact"],
          ["DELETE", "forms/contact"],
        ] as const)
          expect([method, path, await ask(method, path)]).toEqual([method, path, 403])
        const add = async (to: string) =>
          (await call("/admin/api/redirects", { method: "POST", headers, json: { from: "/own", to } })).status
        expect(await add("/landing")).toBe(201)
        expect(await add("/other")).toBe(409)
        expect(await db.sql`select to_path from cms_redirects where from_path = '/own'`).toEqual([
          { to_path: "/landing" },
        ])
      })
    })

    describe("an import of a folder, and of the archive of its site into another", () => {
      const clear = async () => {
        for (const table of ["cms_menus", "cms_redirects", "cms_redirect_sets", "cms_submissions", "cms_tenants"])
          await db.exec(`delete from ${table}`)
      }
      let folder: string
      beforeEach(async () => {
        await clear()
        for (const id of ["a", "b"])
          if (db.dialect === "postgres")
            await db.run`insert into cms_tenants (id, slug, name, status, settings, created_at) values (${id}, ${id}, ${id}, 'active', cast(cast(${"{}"} as text) as jsonb), ${OLD})`
          else
            await db.run`insert into cms_tenants (id, slug, name, status, settings, created_at) values (${id}, ${id}, ${id}, 'active', ${"{}"}, ${OLD})`
        folder = await mkdtemp(join(tmpdir(), "cms-folder-"))
        await writeFolder(folder, {
          "posts/1.hello.md": "---\ntitle: Hello\n---\n![A cat](./cat.png)\n\n[Later](later.md)\n",
          "posts/idea.md": "---\ntitle: Idea\ndraft: true\n---\nNot yet.\n",
          "posts/later.md": "---\ntitle: Later\ndate: 2998-12-31\n---\nSoon.\n",
          "posts/cat.png": TAGGED,
        })
      })
      afterEach(async () => {
        await clear()
        await rm(folder, { recursive: true, force: true })
      })

      const rowsOf = async (tenant: string) =>
        JSON.stringify([
          await db.sql`select collection, id, locale, path, status, data, body, published_at, unpublish_at, trashed_at from cms_entries where tenant_id = ${tenant} order by collection, id`,
          await db.sql`select name, type, singleton, read_by from cms_collections where tenant_id = ${tenant} order by name`,
          await db.sql`select name, items from cms_menus where tenant_id = ${tenant}`,
          await db.sql`select from_path, to_path, status from cms_redirects where tenant_id = ${tenant}`,
          await db.sql`select settings from cms_tenants where id = ${tenant}`,
        ])
      const fileOf = async (tenant: string) => {
        const files = await db.sql<{ id: string; name: string; folder: string; alt: string | null }>`
          select id, name, folder, alt from cms_media where tenant_id = ${tenant}`
        expect(files).toHaveLength(1)
        return files[0]!
      }

      test("makes the same site twice: entries, files under new ids, menus, redirects and settings", async () => {
        const a = await siteFor("ada", ["cms:import"])
        const readFolder = async () => {
          const lines: string[] = []
          const code = await importMarkdown({
            dir: folder,
            collection: undefined,
            folders: new Map(),
            prefixes: new Map(),
            site: a,
            send: async () => new Response(null, { status: 404 }),
            out: (line) => void lines.push(line),
            failFile: failed,
            failSite: failed,
          })
          return [code, lines.at(-1)]
        }
        expect(await readFolder()).toEqual([0, "imported 3 posts, 1 media"])
        const { id: cat, ...catRow } = await fileOf("a")
        expect(catRow).toMatchObject({ folder: "markdown/posts", alt: "A cat" })
        const first = await rowsOf("a")
        expect(await readFolder()).toEqual([0, "imported 0 posts, 0 media; skipped 3 (exists)"])
        expect(await rowsOf("a")).toBe(first)

        const schema = {
          type: "object",
          properties: { title: { type: "string" }, picture: { type: "string", "x-hamur-cms": "media" } },
        }
        const form = {
          type: "object",
          "x-hamur-cms": "form",
          properties: { message: { type: "string" }, at: { type: "string", format: "date" } },
          required: ["message"],
        }
        const made = [
          await a.createCollection({ name: "events", type: "data", singleton: false, schema, read: "policy" }),
          await a.createCollection({ name: "contact", type: "data", singleton: false, schema: form, read: "everyone" }),
          await a.create("events", { id: "fair", data: { title: "Fair", picture: cat } }),
          await a.createMenu({ name: "main", items: [{ label: "Cat", url: `/_hamur/cms/media/${cat}` }] }),
          await a.redirect("/old", "/posts/hello"),
          await a.saveSettings({ version: 0, timeZone: "Europe/Istanbul" }),
        ]
        expect(made.map(({ problem }) => problem)).toEqual(made.map(() => undefined))
        await db.exec(
          `insert into cms_submissions (tenant_id, id, form, data, created_at) values ('a', 'm1', 'contact', '{}', '2026-01-01 00:00:00')`,
        )

        const run = { tenant: "a", name: exportName(new Date()) }
        const warnings: string[] = []
        await runExport({ db, store: blobs, log: { warn: (line) => void warnings.push(line) } }, run)
        expect(warnings).toEqual([])
        const { body } = await blobs.serve({ request: new Request("https://a.test/") } as HamurEvent, exportFile(run))
        const archive = new Blob([await new Response(body).bytes()])

        const b = await siteFor("grace", ["cms:import"], "b.test")
        const readArchive = async () => {
          const lines: string[] = []
          const code = await importArchive({
            read: () => tarBytes(archive, failed),
            site: b,
            out: (line) => void lines.push(line),
            failFile: failed,
            failSite: failed,
          })
          return [code, lines.at(-1)]
        }
        expect(await readArchive()).toEqual([0, "imported 1 events, 3 posts, 1 media"])
        const { id: copy, ...copyRow } = await fileOf("b")
        expect(copy).not.toBe(cat)
        expect(copyRow).toEqual(catRow)
        const [from, to] = [await rowsOf("a"), await rowsOf("b")]
        expect(from).toContain(cat)
        expect(to).not.toContain(cat)
        expect(to.replaceAll(copy, cat)).toBe(from)
        const formOf = async (site: typeof a) =>
          JSON.stringify((await site.collections()).find(({ name }) => name === "contact")!.schema)
        expect(await formOf(b)).toBe(await formOf(a))
        expect(await db.sql`select tenant_id from cms_submissions`).toEqual([{ tenant_id: "a" }])
        expect(await readArchive()).toEqual([0, "imported 0 events, 0 posts, 0 media; skipped 5 (exists)"])
        expect(await rowsOf("b")).toBe(to)
      })

      test("a group of translations, the locale fallback and the redirect of a moved translation come back", async () => {
        deps.locales = {
          list: ["en", "fr", "tr"].map((code) => ({ code })),
          defaultLocale: "en",
          localePath: async (_event, path, code) => (code === "en" ? path : `/${code}${path}`),
        }
        try {
          const a = await siteFor("ada", ["cms:import"])
          const headers = await token("ada")
          const post = (id: string, more: object = {}) =>
            a.create("posts", { id, path: `/posts/${id}`, data: { title: id }, ...more })
          const problems = [
            await post("hello"),
            await a.publish("posts", "hello", 1, {}),
            await post("bonjour", { locale: "fr", translationOf: "hello" }),
            await a.publish("posts", "bonjour", 1, {}),
          ]
          const moved = { method: "PATCH", json: { version: 2, path: "/posts/salut" }, headers }
          expect((await call("/api/_cms/posts/bonjour", moved)).status).toBe(200)
          await Bun.sleep(10)
          problems.push(await a.update("posts", "hello", { version: 2, data: { title: "Hello again" } }))
          await Bun.sleep(10)
          problems.push(await post("merhaba", { locale: "tr", translationOf: "bonjour" }))
          problems.push(await a.saveSettings({ version: 0, localeFallback: true }))
          expect(problems.map(({ problem }) => problem)).toEqual(problems.map(() => undefined))

          const run = { tenant: "a", name: exportName(new Date()) }
          await runExport({ db, store: blobs, log: { warn: () => {} } }, run)
          const { body } = await blobs.serve({ request: new Request("https://a.test/") } as HamurEvent, exportFile(run))
          const archive = new Blob([await new Response(body).bytes()])
          const b = await siteFor("grace", ["cms:import"], "b.test")
          const readArchive = async () => {
            const lines: string[] = []
            const code = await importArchive({
              read: () => tarBytes(archive, failed),
              site: b,
              out: (line) => void lines.push(line),
              failFile: failed,
              failSite: failed,
            })
            return { code, lines }
          }
          const { code, lines } = await readArchive()
          expect([code, lines.at(-1)]).toEqual([0, "imported 3 posts, 0 media"])
          expect(lines).toContain("settings: localeFallback")
          expect(lines).toContain("out of date: 1 translation, which the site does not mark, first posts/bonjour")
          expect(
            await db.sql`select id, locale, path, status, translation_of from cms_entries where tenant_id = 'b' order by id`,
          ).toEqual([
            { id: "bonjour", locale: "fr", path: "/posts/salut", status: "published", translation_of: "hello" },
            { id: "hello", locale: "", path: "/posts/hello", status: "published", translation_of: null },
            { id: "merhaba", locale: "tr", path: "/posts/merhaba", status: "draft", translation_of: "hello" },
          ])
          expect(await db.sql`select from_path, to_path from cms_redirects where tenant_id = 'b'`).toEqual([
            { from_path: "/fr/posts/bonjour", to_path: "/fr/posts/salut" },
          ])
          expect(await b.settings()).toMatchObject({ body: { localeFallback: true } })
          const before = await rowsOf("b")
          const again = await readArchive()
          expect([again.code, again.lines.at(-1)]).toEqual([0, "imported 0 posts, 0 media; skipped 3 (exists)"])
          expect(await rowsOf("b")).toBe(before)
        } finally {
          delete deps.locales
        }
      })
    })

    if (maxValues !== undefined) {
      test("a draft query with a LIKE pattern over the bytes D1 takes is a 400", async () => {
        const headers = await session("ada")
        const ask = (value: string) => call(`/api/_cms/posts?drafts=1&where[title][like]=${value}`, { headers })
        expect((await ask("a".repeat(50))).status).toBe(200)
        const refused = await ask("a".repeat(51))
        expect(refused.status).toBe(400)
        expect(((await refused.json()) as { message: string }).message).toContain(
          "LIKE takes a pattern of at most 50 bytes on D1",
        )
      })

      test("a draft query of more values than D1 binds is a 400", async () => {
        const where = Array.from({ length: 100 }, (_, index) => `&where[f${index}]=x`).join("")
        const answer = await call(`/api/_cms/posts?drafts=1${where}`, {
          headers: await session("ada"),
        })
        expect(answer.status).toBe(400)
        expect(((await answer.json()) as { message: string }).message).toContain("this query is too large for D1")
      })
    }
  })
}

suite("sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
suite(
  "d1 (fake)",
  "sqlite",
  () => openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
  { maxValues: 100 },
)
const { HAMUR_TEST_POSTGRES_URL: postgres, HAMUR_TEST_MYSQL_URL: mysql } = process.env
const postgresURL = ownDatabase(postgres, "hamur_cms_content_api")
const mysqlURL = ownDatabase(mysql, "hamur_cms_content_api")
suite(
  "postgres",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresURL() } as never),
  { skip: postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set" },
)
suite("mysql", "mysql", async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlURL() } as never), {
  skip: mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
})

describe("the OpenAPI document", () => {
  type Operation = {
    operationId: string
    security: unknown
    parameters: Array<{ name: string; in: string }>
    requestBody?: { content: Record<string, { schema: { required: string[] } }> }
    responses: Record<string, { content?: Record<string, { schema: { oneOf?: unknown[] } }> }>
  }

  test("lists each route with its body, its answers and the access token, and no other", async () => {
    const document = await getOpenAPIDocument({ routes })
    const operations = Object.entries(document.paths).flatMap(([path, item]) =>
      Object.entries(item).map(([method, operation]) => [`${method} ${path}`, operation as Operation] as const),
    )
    operations.sort(([one], [two]) => (one < two ? -1 : 1))
    const of = Object.fromEntries(operations)
    const id = "/api/_cms/{collection}/{id}"
    const write = ["400", "401", "403", "404", "409", "413", "415"]
    expect(
      operations.map(([name, { responses, requestBody }]) => [
        name,
        Object.keys(responses).sort(),
        requestBody?.content["application/json"]!.schema.required,
      ]),
    ).toEqual([
      [`delete ${id}`, ["200", ...write], ["version"]],
      ["get /api/_cms/media", ["200", "400"], undefined],
      ["get /api/_cms/{collection}", ["200", "400", "401", "403", "404"], undefined],
      [`get ${id}`, ["200", "400", "401", "403", "404", "409"], undefined],
      [`patch ${id}`, ["200", ...write, "422"], ["version"]],
      [
        "post /api/_cms/comments/{collection}",
        ["201", "303", "400", "401", "403", "404", "413", "415", "422", "429", "503"],
        ["text"],
      ],
      [
        "post /api/_cms/forms/{form}",
        ["201", "303", "400", "403", "404", "413", "415", "422", "429", "503"],
        undefined,
      ],
      ["post /api/_cms/media", ["201", ...write], ["name", "type", "bytes"]],
      ["post /api/_cms/media/{id}/cancel", ["200", "401", "403", "404", "415"], undefined],
      ["post /api/_cms/media/{id}/complete", ["200", "401", "403", "404", "409", "413", "415"], undefined],
      ["post /api/_cms/{collection}", ["201", ...write, "422"], ["data"]],
      [`post ${id}/publish`, ["200", ...write], ["version"]],
      [`post ${id}/restore`, ["200", ...write], ["version"]],
      [`post ${id}/review`, ["200", ...write], ["version", "review"]],
      [`post ${id}/schedule`, ["200", ...write], ["version"]],
      [`post ${id}/unpublish`, ["200", ...write], ["version"]],
    ])
    for (const name of ["get /api/_cms/{collection}", `get ${id}`]) {
      expect(of[name]!.parameters.find(({ name }) => name === "drafts")).toMatchObject({
        in: "query",
        schema: { const: "1" },
      })
      expect(of[name]!.responses[200]!.content!["application/json"]!.schema.oneOf).toHaveLength(2)
      expect(of[name]!.security).toEqual([{}, { accessToken: [] }])
    }
    expect(of[`patch ${id}`]!.security).toEqual([{ accessToken: [] }])
  })

  test("declares the scheme its security names, unless the app declares one of that name", () => {
    const declared = (openapi: unknown) => {
      const hamur = { options: { server: { openapi } } }
      setupOpenAPI(hamur as never)
      return (hamur.options.server.openapi as { components?: { securitySchemes: unknown } } | false) || false
    }
    const accessToken = { type: "http", scheme: "bearer", description: "An access token of @hamur/auth" }
    expect(declared(false)).toBe(false)
    expect(declared({ path: "/o.json", components: { schemas: { A: {} }, securitySchemes: { session: {} } } })).toEqual(
      {
        path: "/o.json",
        components: { schemas: { A: {} }, securitySchemes: { accessToken, session: {} } },
      } as never,
    )
    expect(declared({ components: { securitySchemes: { accessToken: { type: "oauth2" } } } })).toEqual({
      components: { securitySchemes: { accessToken: { type: "oauth2" } } },
    } as never)
  })
})
