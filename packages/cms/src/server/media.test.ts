import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { appGrant } from "@hamur/content/db"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { png } from "../../../../tests/utils/png.ts"
import { useCmsPolicies } from "../../../../tests/utils/cms-policies.ts"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"
import { openFsDriver } from "../../../blob/src/drivers/fs.ts"
import { createBlobStore } from "../../../blob/src/runtime/store.ts"
import type { BlobStore } from "../../../blob/src/types.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate } from "../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import { setAuthz } from "../../../hamur/src/server/authz/define.ts"
import { defineListener, setAppEvents } from "../../../hamur/src/server/app-events.ts"
import { configureAppKey } from "../../../hamur/src/server/crypto/app-key.ts"
import { answerTags, cachedHandler } from "../../../hamur/src/server/cache.ts"
import { createEvent, eventInternals } from "../../../hamur/src/server/event.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../../hamur/src/server/storage/index.ts"
import { collectPrerenderRoutes, markPrerender } from "../../../hamur/src/shared/prerender.ts"
import type { SiteConfig } from "../../../hamur/src/shared/site.ts"
import { createImageEndpoint } from "../../../image/src/server/endpoint.ts"
import { createError, isHamurError, type HamurEvent, type StandardSchemaV1 } from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import cmsEvents from "../events.ts"
import { answerAdminApi } from "./admin/api.ts"
import { readEntry } from "./admin/entries.ts"
import type { AdminMediaFile } from "./admin/media.ts"
import type { AdminDeps } from "./admin/types.ts"
import { createEntryStore } from "./entries.ts"
import { createMediaFiles } from "./media-files.ts"
import { createMediaApi } from "./media-api.ts"
import { createMediaReader } from "./media-reader.ts"
import { isAnimated, sniffMedia } from "./media-type.ts"
import { createMediaUrls } from "./media-url.ts"
import { sweepUploads, type AdminMedia } from "./media.ts"
import { announceMedia, type MediaAnnouncement } from "./media-writes.ts"
import { createEntry, deleteEntry, statement, sweepDue, trashEntry, updateEntry, type Writer } from "./publish.ts"

const told: unknown[] = []
setAppEvents({
  events: [async () => ({ default: cmsEvents })],
  listeners: [
    {
      name: "cms-usage",
      on: "cms.usage",
      queue: false,
      load: async () => ({ default: defineListener({ on: "cms.usage", run: (payload) => void told.push(payload) }) }),
    },
  ],
})

const SITE = "https://a.test"
const silent = { dev: false, warn: () => {} }
const PNG = png(8, 4)
const OTHER = png(6, 6)
const SVG = new TextEncoder().encode(
  '<?xml version="1.0"?><!-- x --><svg xmlns="http://www.w3.org/2000/svg" width="3" height="2"/>',
)
/** A JPEG with a comment, and the same without it. */
const jpeg = (comment = "") => {
  const text = new TextEncoder().encode(comment)
  const frame = [0xff, 0xc0, 0, 11, 8, 0, 4, 0, 8, 1, 1, 0x11, 0]
  const scan = [0xff, 0xda, 0, 8, 1, 1, 0, 0, 0x3f, 0, 0x12, 0x34, 0xff, 0xd9]
  return new Uint8Array([
    ...[0xff, 0xd8],
    ...(comment ? [0xff, 0xfe, 0, text.length + 2, ...text] : []),
    ...frame,
    ...scan,
  ])
}
const PLACE = "41.0082N 28.9784E"
/** A PNG of `size` bytes: `bytes` with a colour profile that fills it up. */
const sized = (bytes: Uint8Array, size: number) => {
  const chunk = new Uint8Array(size - bytes.length)
  new DataView(chunk.buffer).setUint32(0, chunk.length - 12)
  chunk.set(new TextEncoder().encode("iCCP"), 4)
  return Buffer.concat([bytes.subarray(0, -12), chunk, bytes.subarray(-12)])
}
const HTML = new TextEncoder().encode("<!doctype html><script>alert(1)</script>")

let db: Database
let store: BlobStore
let dir: string
beforeAll(async () => {
  configureAppKey(btoa("k".repeat(32)), silent)
  dir = await mkdtemp(join(tmpdir(), "cms-media-"))
  const driver = openFsDriver({ driver: "fs", base: dir }, () => undefined)
  store = createBlobStore(async () => driver)
})
afterAll(async () => {
  configureAppKey(undefined, silent)
  setAuthz(undefined)
  await rm(dir, { recursive: true, force: true })
})

const tenant = (event: HamurEvent) => event.request.headers.get("x-tenant") ?? "a"
const images = { route: "/_hamur/image/", maxBytes: 1e6, maxPixels: 1e6, widths: [256] }
const filesWith = (presigns: boolean, over?: BlobStore) =>
  createMediaFiles({
    db: () => db,
    store: () => over ?? store,
    tenant,
    urls: () => createMediaUrls("/", images),
    baseURL: "/",
    presigns,
  })
const files = filesWith(false)

const deps: AdminDeps = {
  admin: { path: "/admin", baseURL: "/", trailingSlash: "ignore", assets: { styles: [] }, collections: [] },
  schemas: {},
  appCollections: ["posts"],
  db: () => db,
  user: async (event) => event.request.headers.get("x-user") ?? undefined,
  tenant,
  site: () => ({ name: "A" }),
  login: "/login",
  announce: async (announcement) => {
    if ("media" in announcement) await announceMedia(db, announcement)
  },
  media: () => ({
    store,
    limits: { free: {}, small: { mediaBytes: 300 } },
    urls: createMediaUrls("/", images),
    uploadURL: files.uploadURL,
  }),
}

type Init = { method?: string; user?: string; site?: string; json?: unknown }

function eventOf(path: string, init: RequestInit & { site?: string } = {}): HamurEvent {
  const { site = "a", ...rest } = init
  const headers = new Headers(rest.headers)
  headers.set("x-tenant", site)
  return createEvent(new Request(`${SITE}${path}`, { ...rest, headers }))
}

async function api<T = AdminMedia>(
  path: string,
  init: Init = {},
  given: AdminDeps = deps,
): Promise<{ status: number; body: T & { message?: string } }> {
  const { user = "ada", site = "a", json, method = json === undefined ? "GET" : "POST" } = init
  const event = eventOf(`/admin/api/media${path}`, {
    method,
    site,
    headers: {
      "x-user": user,
      ...(method === "GET" ? {} : { "content-type": "application/json", "sec-fetch-site": "same-origin" }),
    },
    ...(method === "GET" ? {} : { body: JSON.stringify(json ?? {}) }),
  })
  const response = await answerAdminApi(event, given)
  return { status: response.status, body: (await response.json()) as T & { message?: string } }
}

/** The status and message of an answer, thrown or returned. */
async function outcome(run: Promise<Response>): Promise<[number, string]> {
  try {
    const response = await run
    return [response.status, await response.text()]
  } catch (error) {
    if (isHamurError(error)) return [error.status, error.message]
    throw error
  }
}

const reserve = async (type: string, bytes: number, init: Init & { name?: string; folder?: string } = {}) => {
  const { name = "photo.png", folder, ...rest } = init
  return api<{ id: string; uploadURL: string }>("", {
    ...rest,
    json: { name, type, bytes, ...(folder === undefined ? {} : { folder }) },
  })
}

const send = (url: string, body: Uint8Array, type: string, site = "a") =>
  outcome(
    files.receive(
      eventOf(url, {
        method: "PUT",
        site,
        body: body as Uint8Array<ArrayBuffer>,
        headers: { "content-type": type, "content-length": String(body.length) },
      }),
    ),
  )

/** A file uploaded through the API and the CMS's own upload route. */
async function upload(
  bytes: Uint8Array = PNG,
  { type = "image/png", ...init }: Init & { name?: string; folder?: string; type?: string } = {},
): Promise<AdminMedia> {
  const made = await reserve(type, bytes.length, init)
  expect([made.status, made.body.message]).toEqual([201, undefined])
  expect((await send(made.body.uploadURL, bytes, type, init.site))[0]).toBe(204)
  const done = await api(`/${made.body.id}/complete`, { ...init, json: {} })
  expect([done.status, done.body.message]).toEqual([200, undefined])
  return done.body
}

const atSite = (event: HamurEvent, site = "a"): HamurEvent => {
  eventInternals(event).tenant = { tenant: site } as SiteConfig
  return event
}
/** The request of a page of `site`. */
const pageOf = (site = "a") => atSite(createEvent(new Request(`${SITE}/page`)), site)

/** A served file, read whole so its handle is closed. */
async function get(path: string, site = "a"): Promise<Response> {
  const { status, headers, body } = await files.answer(eventOf(path, { site }))
  return new Response(body && (await new Response(body).arrayBuffer()), { status, headers })
}
const MISSING: [number, string] = [404, "Blob not found"]

const held = async (site = "a") =>
  Number(
    (
      await db.first<{
        value: number | string
      }>`SELECT value FROM cms_usage WHERE tenant_id = ${site} AND metric = 'media_bytes'`
    )?.value ?? 0,
  )
const blobs = async (site = "a") => (await store.list({ prefix: `${site}/` })).blobs.map(({ pathname }) => pathname)
/** The signed URLs whose paths are still to be cleared. */
const signed = async () => Number((await db.first<{ n: number }>`SELECT COUNT(*) AS n FROM cms_media_uploads`)!.n)
/** `cms:due` as it runs `seconds` from now. */
const sweepIn = (seconds: number) => sweepUploads(db, store, { now: new Date(Date.now() + seconds * 1000) })
const DAY = 86_400
/** Runs `act` once, right before the next batch any request sends: what another server's request does in that moment. */
function beforeBatch(act: () => Promise<unknown>): void {
  const real = db
  let acted = false
  db = new Proxy(real, {
    get(target, key) {
      if (key === "batch")
        return async (queries: Parameters<Database["batch"]>[0]) => {
          db = real
          if (!acted) {
            acted = true
            await act()
          }
          return real.batch(queries)
        }
      const value: unknown = Reflect.get(target, key, target)
      return typeof value === "function" ? value.bind(target) : value
    },
  })
}
const rows = async () => Number((await db.first<{ n: number }>`SELECT COUNT(*) AS n FROM cms_media`)!.n)

/** A block whose prop `cover` holds a file. */
const HERO = { properties: { cover: { type: "string", "x-hamur-cms": "media" } } }
const anyProps: StandardSchemaV1 = {
  "~standard": { version: 1, vendor: "test", validate: (value) => ({ value }) },
}

const writer = (site = "a"): Writer => ({ db, tenant: site, user: "ada", announce: async () => {} })

async function migrationsOf(dialect: Dialect) {
  const from = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(from)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(from, file)).text(), checksum: file }
    }),
  )
}

async function settings(site: string, plan: string, value: unknown = {}): Promise<void> {
  await db.run`DELETE FROM cms_tenants WHERE id = ${site}`
  const now = new Date()
  await db.run`INSERT INTO cms_tenants (id, slug, name, plan, status, settings, created_at) VALUES (${site}, ${site}, ${site}, ${plan}, 'active', '{}', ${now})`
  if (db.dialect === "postgres")
    await db.run`UPDATE cms_tenants SET settings = CAST(CAST(${JSON.stringify(value)} AS text) AS jsonb) WHERE id = ${site}`
  else await db.run`UPDATE cms_tenants SET settings = ${JSON.stringify(value)} WHERE id = ${site}`
}

function suite(name: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      if (name.startsWith("d1")) for (const { sql } of await migrationsOf(dialect)) await db.exec(sql)
      else await migrate(db, await migrationsOf(dialect))
      const now = new Date()
      await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${now}), ('a', 'cy', 'author', ${now}), ('a', 'dee', 'contributor', ${now}), ('b', 'grace', 'admin', ${now})`
      await useCmsPolicies({ database: () => db, user: deps.user, tenant })
    })
    afterAll(() => db.close())
    beforeEach(async () => {
      for (const table of [
        "cms_media",
        "cms_media_uploads",
        "cms_media_usage",
        "cms_media_writes",
        "cms_usage",
        "cms_entries",
        "cms_deletes",
        "cms_revisions",
        "cms_audit",
        "cms_tenants",
      ])
        await db.exec(`delete from ${table}`)
      for (const site of ["a", "b"]) await store.delete(await blobs(site))
    })

    test("an upload reserves its bytes, and complete keeps what was sent with its real type and size", async () => {
      const made = await reserve("image/png", 5000)
      expect(made.status).toBe(201)
      expect(made.body.id).toMatch(/^[0-9a-f-]{36}$/)
      expect(await held()).toBe(5000)
      expect((await api<{ items: unknown[] }>("")).body.items).toEqual([])
      expect((await reserve("image/jpeg", PNG.length)).body.id).not.toBe(made.body.id)
      const file = await upload(PNG, { type: "image/jpeg", folder: "blog/2026" })
      expect(file).toMatchObject({
        name: "photo.png",
        folder: "blog/2026",
        type: "image/png",
        bytes: PNG.length,
        width: 8,
        height: 4,
        version: 1,
        uses: 0,
        trashed: false,
        url: `/_hamur/cms/media/${file.id}.1.png`,
        thumb: `/_hamur/image/w_256/_hamur/cms/media/${file.id}.1.png.webp`,
      })
      expect(await held()).toBe(5000 + PNG.length * 2)
    })

    test("more than announced is deleted with the 413, and its reservation comes back once", async () => {
      const made = await reserve("video/mp4", 10_000_000)
      const { id } = made.body
      await store.put(`a/.media/${id}`, new Uint8Array(12_000_000))
      const refused = await api(`/${id}/complete`, { json: {} })
      expect([refused.status, refused.body]).toEqual([
        413,
        { message: "This file is 12.0 MB, more than the 10.0 MB announced; it was not kept." } as never,
      ])
      expect([await held(), await blobs(), await rows()]).toEqual([0, [], 0])
      expect((await api(`/${id}/complete`, { json: {} })).status).toBe(404)
      expect(await held()).toBe(0)
    })

    test("an upload that reaches 80 or 100 % of the plan's bytes is told once", async () => {
      await settings("a", "small")
      told.length = 0
      for (const bytes of [239, 1, 59, 1]) expect((await reserve("image/png", bytes)).status).toBe(201)
      expect((await reserve("image/png", 1)).status).toBe(413)
      const crossed = { tenant: "a", metric: "media_bytes", limit: 300 }
      expect(told).toEqual([
        { ...crossed, value: 240 },
        { ...crossed, value: 300 },
      ])
    })

    test("a site whose plan cms.plans does not have is held to the first plan's bytes", async () => {
      await settings("a", "gone")
      const using = { ...deps, media: () => ({ ...deps.media!(), limits: { small: { mediaBytes: 300 }, free: {} } }) }
      const asked = (bytes: number) => api("", { json: { name: "photo.png", type: "image/png", bytes } }, using)
      expect([(await asked(301)).status, (await asked(300)).status]).toEqual([413, 201])
    })

    test("the plan is judged when an upload is reserved and again when it completes", async () => {
      await settings("a", "small")
      const PLAN = "This site's plan allows 0.3 kB of media. Delete some or change the plan."
      expect(await reserve("image/png", 301)).toMatchObject({ status: 413, body: { message: PLAN } })
      const both = await Promise.all([1, 2, 3].map((n) => reserve("image/png", 120, { name: `${n}.png` })))
      expect(both.map(({ status }) => status).sort()).toEqual([201, 201, 413])
      expect(await held()).toBe(240)
      await settings("a", "free")
      const { id } = (await reserve("image/png", 400, { name: "big.png" })).body
      await settings("a", "small")
      await store.put(`a/.media/${id}`, sized(PNG, 400))
      expect(await api(`/${id}/complete`, { json: {} })).toMatchObject({ status: 413, body: { message: PLAN } })
      expect([await held(), await blobs(), await rows()]).toEqual([240, [], 2])
    })

    test("the type is what the bytes are: a claimed one is refused, and SVG only comes in by the settings", async () => {
      const SVG_OFF = "image/svg+xml files are not accepted; add the type in settings"
      expect(await reserve("image/svg+xml", 10)).toMatchObject({ status: 415, body: { message: SVG_OFF } })
      expect((await reserve("text/html", 10)).status).toBe(415)
      for (const [bytes, message] of [
        [SVG, SVG_OFF],
        [HTML, "The content of photo.png is not image/png; it was not kept."],
      ] as const) {
        const made = await reserve("image/png", bytes.length)
        expect((await send(made.body.uploadURL, bytes, "image/png"))[0]).toBe(204)
        expect(await api(`/${made.body.id}/complete`, { json: {} })).toMatchObject({ status: 415, body: { message } })
        expect([await held(), await blobs(), await rows()]).toEqual([0, [], 0])
      }
      await settings("a", "free", { mediaTypes: ["image/svg+xml", "text/plain"] })
      const file = await upload(SVG, { type: "image/svg+xml", name: 'l"ogo\u00e9.svg' })
      expect([file.type, file.width, file.height, file.url]).toEqual([
        "image/svg+xml",
        3,
        2,
        `/_hamur/cms/media/${file.id}.1.svg`,
      ])
      const served = await get(file.url)
      expect(served.headers.get("content-disposition")).toBe(
        "attachment; filename=\"l_ogo_.svg\"; filename*=UTF-8''l%22ogo%C3%A9.svg",
      )
      expect(served.headers.get("content-security-policy")).toContain("sandbox")
      expect(served.headers.get("x-content-type-options")).toBe("nosniff")
      expect((await upload(HTML, { type: "text/plain", name: "a.txt" })).url).toEndWith(".1.bin")
    })

    test("a photo is stored without its place, by a complete and by a replace, and counted as it is stored", async () => {
      const photo = jpeg(PLACE)
      const stored = async (file: AdminMedia) => new Uint8Array(await (await get(file.url)).arrayBuffer())
      const file = await upload(photo, { type: "audio/mpeg", name: "a.jpg" })
      expect(file).toMatchObject({ type: "image/jpeg", bytes: jpeg().length, width: 8, height: 4 })
      expect(await stored(file)).toEqual(jpeg())
      expect([await held(), (await blobs()).length]).toEqual([jpeg().length, 1])
      const made = await reserve("image/jpeg", photo.length, { name: "new.jpg" })
      expect((await send(made.body.uploadURL, photo, "image/jpeg"))[0]).toBe(204)
      const replaced = await api(`/${file.id}/replace`, { json: { upload: made.body.id, version: 1 } })
      expect(replaced.body).toMatchObject({ version: 2, bytes: jpeg().length })
      expect(await stored(replaced.body)).toEqual(jpeg())
      expect([await held(), (await blobs()).length, await rows()]).toEqual([jpeg().length, 1, 1])
    })

    test("a picture whose metadata cannot be removed is not kept: no row, no bytes and no reservation", async () => {
      const heic = new TextEncoder().encode("\0\0\0\x10ftypheic\0\0\0\0")
      const refusal = (name: string) => ({
        status: 415,
        body: {
          message: `The metadata of ${name} could not be removed, so the file was not kept. Save the picture again as a JPEG or PNG and upload that.`,
        },
      })
      const staged = async () => {
        const { body } = await reserve("image/heic", heic.length, { name: "a.heic" })
        expect((await send(body.uploadURL, heic, "image/heic"))[0]).toBe(204)
        return body.id
      }
      expect(await api(`/${await staged()}/complete`, { json: {} })).toMatchObject(refusal("a.heic"))
      expect([await held(), await blobs(), await rows()]).toEqual([0, [], 0])
      const late = jpeg().with(5, 1)
      const cut = await reserve("image/jpeg", late.length, { name: "b.jpg" })
      await send(cut.body.uploadURL, late, "image/jpeg")
      expect(await api(`/${cut.body.id}/complete`, { json: {} })).toMatchObject(refusal("b.jpg"))
      const file = await upload()
      const replacing = { json: { upload: await staged(), version: 1 } }
      expect(await api(`/${file.id}/replace`, replacing)).toMatchObject(refusal("a.heic"))
      expect([await held(), (await blobs()).length, await rows()]).toEqual([PNG.length, 1, 1])
      expect((await get(file.url)).status).toBe(200)
    })

    test("a TIFF is taken only when the settings list it, and stored as it came", async () => {
      const tiff = new TextEncoder().encode(`II*\0${PLACE}`)
      const refusal = {
        status: 415,
        body: { message: "image/tiff files are not accepted; add the type in settings" },
      }
      expect(await reserve("image/tiff", tiff.length)).toMatchObject(refusal)
      const made = await reserve("image/png", tiff.length)
      await send(made.body.uploadURL, tiff, "image/png")
      expect(await api(`/${made.body.id}/complete`, { json: {} })).toMatchObject(refusal)
      expect([await held(), await blobs(), await rows()]).toEqual([0, [], 0])
      await settings("a", "free", { mediaTypes: ["image/tiff"] })
      const file = await upload(tiff, { type: "image/tiff", name: "a.tiff" })
      expect([file.type, file.bytes]).toEqual(["image/tiff", tiff.length])
      expect(new Uint8Array(await (await get(file.url)).arrayBuffer())).toEqual(tiff)
    })

    test("a reservation takes the alternative text of a new file, not of one that replaces another", async () => {
      const asked = (json: Record<string, unknown>) =>
        api<{ id: string; uploadURL: string }>("", {
          json: { name: "lake.png", type: "image/png", bytes: PNG.length, ...json },
        })
      const made = await asked({ alt: "A lake" })
      await send(made.body.uploadURL, PNG, "image/png")
      expect((await api(`/${made.body.id}/complete`, { json: {} })).body).toMatchObject({ alt: "A lake" })
      expect(await asked({ alt: "x", replaces: made.body.id })).toMatchObject({
        status: 400,
        body: { message: "alt is for a new file; one that is replaced keeps its own" },
      })
      expect(await asked({ focal: { x: 0, y: 0 }, replaces: made.body.id })).toMatchObject({
        status: 400,
        body: { message: "focal is for a new file; one that is replaced keeps its own" },
      })
      for (const focal of [{ x: 1.1, y: 0 }, { x: "0", y: 0 }, { x: 0 }, 1])
        expect(await asked({ focal })).toMatchObject({
          status: 400,
          body: { message: expect.stringContaining("focal must be null or { x, y }, each from 0 to 1") },
        })
      const pointed = await asked({ focal: { x: 0.25, y: 1 } })
      await send(pointed.body.uploadURL, PNG, "image/png")
      expect((await api(`/${pointed.body.id}/complete`, { json: {} })).body.focal).toEqual({ x: 0.25, y: 1 })
      expect(await asked({ alt: "x".repeat(2001) })).toMatchObject({
        status: 400,
        body: { message: "alt must be null or a text of at most 2000 characters" },
      })
    })

    test("an upload names no id, key or tenant, and its name and folder stay names", async () => {
      for (const extra of [{ id: "x" }, { key: "b/.media/x" }, { tenant: "b" }])
        expect(
          (await api("", { json: { name: "a.png", type: "image/png", bytes: 1, ...extra } })).body.message,
        ).toStartWith("an upload has no key ")
      for (const name of ["", " ", "a/b.png", "a\\b", "a\r\nb", "x".repeat(256)])
        expect((await reserve("image/png", 1, { name })).status).toBe(400)
      for (const folder of ["/a", "a/", "a//b", "../b", "a/ b", "a\u0000"])
        expect((await reserve("image/png", 1, { folder })).status).toBe(400)
      for (const bytes of [0, -1, 1.5, "5"]) expect((await reserve("image/png", bytes as number)).status).toBe(400)
      for (const type of ["image", "image/png, text/html", "image/png; a=b"])
        expect((await reserve(type, 1)).status).toBe(400)
      const names = []
      for (let n = 0; n < 3; n++) names.push((await upload()).name)
      expect(names).toEqual(["photo.png", "photo-2.png", "photo-3.png"])
      expect((await upload(PNG, { folder: "b" })).name).toBe("photo.png")
    })

    test("the upload route takes one signed path, type and size, of the site and the upload it was signed for", async () => {
      const made = await reserve("image/png", PNG.length)
      const other = await reserve("image/png", PNG.length, { name: "two.png" })
      const { id, uploadURL } = made.body
      const INVALID: [number, string] = [403, "Invalid or expired link"]
      expect(uploadURL).toStartWith(`/_hamur/cms/media/${id}?`)
      expect(await send(uploadURL.replace(id, other.body.id), PNG, "image/png")).toEqual(INVALID)
      expect(await send(uploadURL, PNG, "image/png", "b")).toEqual(INVALID)
      expect(await send(`/_hamur/cms/media/${id}`, PNG, "image/png")).toEqual(INVALID)
      expect((await send(uploadURL, PNG, "text/html"))[0]).toBe(415)
      expect((await send(uploadURL, Buffer.concat([PNG, PNG]), "image/png"))[0]).toBe(400)
      const chunked = (...parts: Uint8Array[]) =>
        outcome(
          files.receive(
            eventOf(uploadURL, {
              method: "PUT",
              body: new Blob(parts as BlobPart[]).stream(),
              headers: { "content-type": "image/png" },
            }),
          ),
        )
      expect((await chunked(PNG, PNG))[0]).toBe(413)
      expect(await chunked(PNG.subarray(1))).toEqual([400, `This upload takes ${PNG.length} bytes`])
      expect(await chunked()).toEqual([400, `This upload takes ${PNG.length} bytes`])
      expect(await blobs()).toEqual([])
      expect((await send(uploadURL, PNG, "image/png"))[0]).toBe(204)
      expect((await api(`/${id}/complete`, { json: {} })).status).toBe(200)
      expect(await send(uploadURL, OTHER, "image/png")).toEqual(INVALID)
    })

    test("bytes that end after the site was suspended are refused and not kept", async () => {
      const { id, uploadURL } = (await reserve("image/png", PNG.length)).body
      const refuse = async () => {
        expect(await blobs()).toHaveLength(1)
        throw createError({ status: 403, message: "read-only" })
      }
      const headers = { "content-type": "image/png" }
      const sent = eventOf(uploadURL, { method: "PUT", body: PNG as Uint8Array<ArrayBuffer>, headers })
      expect(await outcome(files.receive(sent, refuse))).toEqual([403, "read-only"])
      expect(await blobs()).toEqual([])
      expect((await send(uploadURL, PNG, "image/png"))[0]).toBe(204)
      expect((await api(`/${id}/complete`, { json: {} })).status).toBe(200)
    })

    test("a presigned URL is bound to the path, the type and the size, and bytes sent after complete are never served", async () => {
      const asked: unknown[] = []
      const signed = filesWith(true, {
        ...store,
        presign: async (pathname, options) => {
          asked.push([pathname, options])
          return "https://bucket.test/x"
        },
      })
      const staged = { tenant: "a", id: "i", key: "a/.media/i", type: "image/png", bytes: 7 }
      expect(await signed.uploadURL(staged)).toBe("https://bucket.test/x")
      expect(asked).toEqual([
        ["a/.media/i", { method: "PUT", contentType: "image/png", contentLength: 7, expiresIn: 900 }],
      ])
      const file = await upload()
      await store.put(`a/.media/${file.id}`, HTML, { contentType: "image/png" })
      expect(new Uint8Array(await (await get(`/_hamur/cms/media/${file.id}.1.png`)).arrayBuffer())).toEqual(
        new Uint8Array(PNG),
      )
    })

    test("two completes of one upload keep one file and count it once", async () => {
      const made = await reserve("image/png", 1000)
      await store.put(`a/.media/${made.body.id}`, PNG)
      const done = await Promise.all([1, 2].map(() => api(`/${made.body.id}/complete`, { json: {} })))
      expect(done.filter(({ status }) => status === 200)).toHaveLength(1)
      expect([await held(), (await blobs()).length, await rows()]).toEqual([PNG.length, 1, 1])
    })

    test("an upload no one completed ends after two hours, its bytes with it, and its reservation comes back once", async () => {
      const made = await reserve("image/png", 1000)
      await store.put(`a/.media/${made.body.id}`, PNG)
      const kept = await upload(PNG, { name: "kept.png" })
      await sweepIn(7100)
      expect(await rows()).toBe(2)
      for (let n = 0; n < 2; n++) await sweepIn(7300)
      expect([await held(), (await blobs()).length, await rows()]).toEqual([PNG.length, 1, 1])
      expect((await api(`/${kept.id}`)).status).toBe(200)
      expect((await api(`/${made.body.id}/complete`, { json: {} })).status).toBe(404)
    })

    test("what a bucket takes again at a signed URL is deleted after two hours, however its upload ended", async () => {
      const again = (id: string) => store.put(`a/.media/${id}`, HTML, { contentType: "image/png" })
      const refused = (await reserve("image/png", HTML.length)).body.id
      await again(refused)
      expect((await api(`/${refused}/complete`, { json: {} })).status).toBe(415)
      const cancelled = (await reserve("image/png", HTML.length)).body.id
      expect((await api(`/${cancelled}/cancel`, { json: {} })).status).toBe(200)
      const kept = await upload(PNG, { name: "kept.png" })
      const replacing = (await reserve("image/png", OTHER.length, { name: "new.png" })).body.id
      await store.put(`a/.media/${replacing}`, OTHER)
      expect((await api(`/${kept.id}/replace`, { json: { upload: replacing, version: 1 } })).status).toBe(200)
      const gone = await upload(PNG, { name: "gone.png" })
      await api(`/${gone.id}`, { method: "DELETE" })
      expect((await api(`/${gone.id}/delete`, { json: {} })).status).toBe(200)
      const ids = [refused, cancelled, kept.id, replacing, gone.id]
      for (const id of ids) await again(id)
      expect([(await blobs()).length, await signed()]).toEqual([6, 7])
      await sweepIn(7100)
      expect((await blobs()).length).toBe(6)
      await sweepIn(7300)
      expect([(await blobs()).length, await signed()]).toEqual([1, 7])
      await again(refused)
      await sweepIn(7300 + DAY)
      expect([(await blobs()).length, await signed(), await held()]).toEqual([1, 0, OTHER.length])
      expect((await get(`/_hamur/cms/media/${kept.id}.2.png`)).status).toBe(200)
    })

    test("an upload whose URL cannot be signed reserves nothing", async () => {
      const unsigned = async () => {
        throw new Error("no key")
      }
      const failing: AdminDeps = { ...deps, media: () => ({ ...deps.media!(), uploadURL: unsigned }) }
      const json = { name: "photo.png", type: "image/png", bytes: 250 }
      await expect(api("", { json }, failing)).rejects.toThrow("no key")
      expect([await held(), await rows(), await signed()]).toEqual([0, 0, 0])
    })

    test("the one who reserved an upload cancels it, once, and no file or other's upload", async () => {
      await settings("a", "small")
      const made = await reserve("image/png", 250, { user: "dee" })
      const { id } = made.body
      const cancel = (user: string, site = "a", file = id) => api(`/${file}/cancel`, { user, site, json: {} })
      expect((await reserve("image/png", 100)).status).toBe(413)
      expect([(await cancel("ada")).status, (await cancel("grace", "b")).status]).toEqual([404, 404])
      expect(await held()).toBe(250)
      expect((await cancel("dee")).status).toBe(200)
      expect([await held(), await rows(), (await cancel("dee")).status]).toEqual([0, 0, 404])
      const file = await upload(PNG, { user: "dee" })
      expect((await cancel("dee", "a", file.id)).status).toBe(404)
      expect((await get(`/_hamur/cms/media/${file.id}.1.png`)).status).toBe(200)
    })

    test("a PUT that outlasts its URL is completed while its reservation holds", async () => {
      const { id } = (await reserve("image/png", PNG.length)).body
      await sweepIn(3600)
      await store.put(`a/.media/${id}`, PNG)
      expect((await api(`/${id}/complete`, { json: {} })).status).toBe(200)
      await sweepIn(7300)
      expect([await held(), (await blobs()).length, await rows()]).toEqual([PNG.length, 1, 1])
    })

    test("a complete that meets a cancel or cms:due leaves the whole file or nothing", async () => {
      const FILE = [PNG.length, 1, 1]
      const NOTHING = [0, 0, 0]
      const left = async () => [await held(), (await blobs()).length, await rows()]
      const staged = async () => {
        for (const table of ["cms_media", "cms_media_uploads", "cms_usage"]) await db.exec(`delete from ${table}`)
        await store.delete(await blobs())
        const { id } = (await reserve("image/png", PNG.length)).body
        await store.put(`a/.media/${id}`, PNG)
        return id
      }
      const complete = async (id: string) => (await api(`/${id}/complete`, { json: {} })).status
      const ends = {
        cancel: async (id: string) => (await api(`/${id}/cancel`, { json: {} })).status,
        sweep: () => sweepIn(7300),
      }
      for (const end of [ends.cancel, ends.sweep]) {
        const late = await staged()
        beforeBatch(() => end(late))
        expect(await complete(late)).toBe(404)
        expect(await left()).toEqual(NOTHING)

        const early = await staged()
        let done = 0
        beforeBatch(async () => (done = await complete(early)))
        const ended = await end(early)
        expect([done, ended]).toEqual([200, end === ends.cancel ? 404 : undefined])
        expect(await left()).toEqual(FILE)
        expect((await get(`/_hamur/cms/media/${early}.1.png`)).status).toBe(200)

        for (let n = 0; n < 5; n++) {
          const id = await staged()
          const [status] = await Promise.all([complete(id), end(id)])
          expect(await left()).toEqual(status === 200 ? FILE : NOTHING)
        }
      }
    })

    test("the copy of a complete that failed or ended is deleted by the sweep", async () => {
      const over = (methods: Partial<BlobStore>): AdminDeps => ({
        ...deps,
        media: () => ({ ...deps.media!(), store: { ...store, ...methods } }),
      })
      const staged = async () => {
        const { id } = (await reserve("image/png", PNG.length)).body
        await store.put(`a/.media/${id}`, PNG)
        return id
      }
      const sweeps = async () => {
        await sweepIn(7300)
        const left = await blobs()
        await sweepIn(7300 + DAY)
        return [left, await signed(), await rows(), await held()]
      }

      const cancelled = await staged()
      const late = over({
        put: async (path, body, options) => {
          expect((await api(`/${cancelled}/cancel`, { json: {} })).status).toBe(200)
          return store.put(path, body, options)
        },
        delete: async () => {
          throw new Error("the bucket said no")
        },
      })
      expect((await api(`/${cancelled}/complete`, { json: {} }, late)).status).toBe(404)
      const [copy, ...others] = await blobs()
      expect([copy?.startsWith(`a/.media/${cancelled}.`), others]).toEqual([true, []])
      expect(await sweeps()).toEqual([[], 0, 0, 0])

      const stopped = over({
        put: async (path, body, options) => {
          await store.put(path, body, options)
          throw new Error("the process ended")
        },
      })
      await expect(api(`/${await staged()}/complete`, { json: {} }, stopped)).rejects.toThrow("the process ended")
      expect((await blobs()).length).toBe(2)
      expect(await sweeps()).toEqual([[], 0, 0, 0])

      const file = await upload()
      expect(await signed()).toBe(1)
      const [key] = await blobs()
      expect(await sweeps()).toEqual([[key], 0, 1, PNG.length])
      expect((await get(file.url)).status).toBe(200)
    })

    test("a complete loses to the sweep that took the path of its copy", async () => {
      const { id } = (await reserve("image/png", PNG.length)).body
      await store.put(`a/.media/${id}`, PNG)
      beforeBatch(async () => {
        await db.run`UPDATE cms_media_uploads SET swept = 1 WHERE id <> ${id}`
      })
      expect((await api(`/${id}/complete`, { json: {} })).status).toBe(404)
      expect([await held(), await blobs(), await rows()]).toEqual([0, [], 0])
    })

    test("a file holds at most 5 GB, so no reservation is past what a sum holds", async () => {
      for (const bytes of [5_000_000_001, Number.MAX_SAFE_INTEGER])
        expect((await reserve("video/mp4", bytes)).status).toBe(413)
      expect((await reserve("video/mp4", 6_000_000_000)).body.message).toBe(
        "This file is 6.0 GB; a file holds at most 5.0 GB.",
      )
      expect((await reserve("video/mp4", 5_000_000_000)).status).toBe(201)
      expect(await held()).toBe(5_000_000_000)
    })

    test("a replace is a new version with a new URL: the old one sends to it, and neither serves the other's bytes", async () => {
      const file = await upload()
      const from = `/_hamur/cms/media/${file.id}.1.png`
      const first = await get(from)
      expect(first.headers.get("cache-control")).toBe("public, max-age=31536000, immutable")
      expect(first.headers.get("content-disposition")).toBeNull()
      expect(await outcome(get(`/_hamur/cms/media/${file.id}.2.png`))).toEqual(MISSING)
      const next = async () => {
        const made = await reserve("image/png", 1000, { name: "new.png" })
        await send(made.body.uploadURL, OTHER, "image/png")
        await store.put(`a/.media/${made.body.id}`, OTHER)
        return made.body.id
      }
      const id = await next()
      const replaced = await api(`/${file.id}/replace`, { json: { upload: id, version: 1 } })
      expect(replaced.body).toMatchObject({ id: file.id, name: "photo.png", version: 2, width: 6, bytes: OTHER.length })
      expect(replaced.body.url).toBe(`/_hamur/cms/media/${file.id}.2.png`)
      const reference = await get(`/_hamur/cms/media/${file.id}`)
      expect([reference.status, reference.headers.get("location"), reference.headers.get("cache-control")]).toEqual([
        302,
        replaced.body.url,
        "no-store",
      ])
      expect([await held(), (await blobs()).length, await rows()]).toEqual([OTHER.length, 1, 1])
      const old = await get(from)
      expect([old.status, old.headers.get("location"), old.headers.get("cache-control")]).toEqual([
        302,
        `/_hamur/cms/media/${file.id}.2.png`,
        "no-store",
      ])
      expect(new Uint8Array(await (await get(old.headers.get("location")!)).arrayBuffer())).toEqual(
        new Uint8Array(OTHER),
      )
      const late = await next()
      expect(await api(`/${file.id}/replace`, { json: { upload: late, version: 1 } })).toMatchObject({
        status: 409,
        body: { message: "photo.png changed since you opened it (version 1, now 2). Reload to see the changes." },
      })
      const both = await Promise.all(
        [1, 2].map(() => api(`/${file.id}/replace`, { json: { upload: late, version: 2 } })),
      )
      expect(both.filter(({ status }) => status === 200)).toHaveLength(1)
      expect([await held(), (await blobs()).length, await rows()]).toEqual([OTHER.length, 1, 1])
    })

    test("a replace that ends at any point leaves one blob once the sweep has run", async () => {
      const failing = (times: number): BlobStore => ({
        ...store,
        delete: async (paths) => {
          if (times-- > 0) throw new Error("the bucket said no")
          return store.delete(paths)
        },
      })
      const over = (store: BlobStore): AdminDeps => ({ ...deps, media: () => ({ ...deps.media!(), store }) })
      const sweeps = async () => {
        await sweepIn(7300)
        await sweepIn(7300 + DAY)
        return [await blobs(), await signed()]
      }
      const keyOf = async (id: string) =>
        (
          await db.sql<{ key: string }>`${statement(
            (bind, dialect) =>
              `SELECT ${dialect === "mysql" ? "`key`" : '"key"'} FROM cms_media WHERE id = ${bind(id)}`,
          )}`
        )[0]!.key
      const next = async () => {
        const { body } = await reserve("image/png", OTHER.length, { name: "new.png" })
        await store.put(`a/.media/${body.id}`, OTHER)
        return body.id
      }
      const file = await upload()
      const replace = async (store: BlobStore, version: number) =>
        (await api(`/${file.id}/replace`, { json: { upload: await next(), version } }, over(store))).status

      const stopped: BlobStore = {
        ...store,
        put: async (path, body, options) => {
          await store.put(path, body, options)
          throw new Error("the process ended")
        },
      }
      await expect(replace(stopped, 1)).rejects.toThrow("the process ended")
      expect((await blobs()).length).toBe(3)
      expect(await sweeps()).toEqual([[await keyOf(file.id)], 0])

      const upload1 = await next()
      const upload2 = await next()
      beforeBatch(async () => {
        expect((await api(`/${file.id}/replace`, { json: { upload: upload2, version: 1 } })).status).toBe(200)
      })
      const lost = await api(`/${file.id}/replace`, { json: { upload: upload1, version: 1 } }, over(failing(1)))
      expect([lost.status, (await blobs()).length]).toEqual([409, 3])
      expect(await sweeps()).toEqual([[await keyOf(file.id)], 0])

      expect(await replace(failing(1), 2)).toBe(200)
      expect((await blobs()).length).toBe(3)
      expect(await sweeps()).toEqual([[await keyOf(file.id)], 0])
      expect((await get(`/_hamur/cms/media/${file.id}.3.png`)).status).toBe(200)
    })

    test("a replace loses to the sweep that took the path of its copy, and the sweep to a replace that ended", async () => {
      const file = await upload()
      const { body: made } = await reserve("image/png", OTHER.length, { name: "new.png" })
      await store.put(`a/.media/${made.id}`, OTHER)
      beforeBatch(() => sweepIn(7300))
      const lost = await api(`/${file.id}/replace`, { json: { upload: made.id, version: 1 } })
      expect([lost.status, (await blobs()).length]).toEqual([404, 1])
      expect((await get(file.url)).status).toBe(200)

      const { body: other } = await reserve("image/png", OTHER.length, { name: "new.png" })
      await store.put(`a/.media/${other.id}`, OTHER)
      const copied = Promise.withResolvers<void>()
      const go = Promise.withResolvers<void>()
      const slow: BlobStore = {
        ...store,
        put: async (path, body, options) => {
          const info = await store.put(path, body, options)
          copied.resolve()
          await go.promise
          return info
        },
      }
      const replacing = api(
        `/${file.id}/replace`,
        { json: { upload: other.id, version: 1 } },
        { ...deps, media: () => ({ ...deps.media!(), store: slow }) },
      )
      await copied.promise
      beforeBatch(async () => {
        go.resolve()
        await replacing
      })
      await sweepIn(7300)
      expect((await replacing).status).toBe(200)
      expect((await get(`/_hamur/cms/media/${file.id}.2.png`)).status).toBe(200)
    })

    test("a replace is under the plan, counted without the bytes it puts away", async () => {
      await settings("a", "small")
      const file = await upload(sized(PNG, 150))
      const made = await reserve("image/png", 150, { name: "b.png" })
      await store.put(`a/.media/${made.body.id}`, sized(OTHER, 150))
      expect((await api(`/${file.id}/replace`, { json: { upload: made.body.id, version: 1 } })).status).toBe(200)
      expect(await held()).toBe(150)
    })

    test("an upload for the place of a file holds the larger of the two, and goes nowhere else", async () => {
      await settings("a", "small")
      const file = await upload(sized(PNG, 150))
      const other = await upload(PNG, { name: "other.png" })
      const full = 150 + PNG.length
      const asked = (replaces: string, bytes: number, user = "ada", site = "a") =>
        api<{ id: string }>("", { user, site, json: { name: "new.png", type: "image/png", bytes, replaces } })
      expect((await reserve("image/png", 200)).status).toBe(413)
      expect((await asked(file.id, 200, "dee")).status).toBe(403)
      expect((await asked(file.id, 200, "grace", "b")).status).toBe(404)
      expect((await asked(file.id, 301)).status).toBe(413)
      const made = await asked(file.id, 150)
      expect([made.status, await held()]).toEqual([201, full])
      expect((await asked(file.id, 150)).status).toBe(413)
      await store.put(`a/.media/${made.body.id}`, sized(OTHER, 150))
      const ELSEWHERE = "new.png was uploaded for the place of another file; replace that file with it"
      expect(await api(`/${made.body.id}/complete`, { json: {} })).toMatchObject({
        status: 409,
        body: { message: ELSEWHERE },
      })
      const wrong = await api(`/${other.id}/replace`, { json: { upload: made.body.id, version: 1 } })
      expect([wrong.status, wrong.body.message]).toEqual([409, ELSEWHERE])
      const done = await api(`/${file.id}/replace`, { json: { upload: made.body.id, version: 1 } })
      expect([done.status, done.body.version, await held()]).toEqual([200, 2, full])
    })

    test("a name as long as a name may be is numbered, its letters whole", async () => {
      const screenshot = "Screenshot 2026-12-19 at 10.15.32 in the 100% _meeting_ room.png"
      expect((await upload(PNG, { name: screenshot })).name).toBe(screenshot)
      expect((await upload(PNG, { name: screenshot })).name).toBe(screenshot.replace(".png", "-2.png"))
      for (const name of [`${"😀".repeat(125)}.png`, `${"a".repeat(150)}.${"b".repeat(104)}`]) {
        expect((await upload(PNG, { name })).name).toBe(name)
        const { name: second } = await upload(PNG, { name })
        expect([second === name, second.length <= 255, second.isWellFormed()]).toEqual([false, true, true])
        expect((await upload(PNG, { name })).name).not.toBe(second)
      }
    })

    test("a picture that moves has its size and is served as it is", async () => {
      const moving = Buffer.concat([
        PNG.subarray(0, 33),
        new Uint8Array([0, 0, 0, 8, ...new TextEncoder().encode("acTL"), ...new Uint8Array(12)]),
        PNG.subarray(33),
      ])
      const file = await upload(moving)
      const own = `/_hamur/cms/media/${file.id}.1`
      expect(file).toMatchObject({ width: 8, height: 4, url: `${own}.raw`, thumb: `${own}.raw` })
      expect(Object.keys(file)).not.toContain("asIs")
      for (const extension of ["raw", "png"]) {
        const served = await get(`${own}.${extension}`)
        expect([served.status, served.headers.get("content-type")]).toEqual([200, "image/png"])
        expect(await files.images.allow(`${file.id}.1.${extension}`, eventOf("/"))).toBe(false)
      }
      expect(await outcome(get(`${own}.jpg`))).toEqual(MISSING)
    })

    test("the image endpoint's store refuses a file it makes no picture of by its row, with no byte read", async () => {
      const gets: string[] = []
      const { images: own } = filesWith(false, {
        ...store,
        get: async (pathname) => {
          gets.push(pathname)
          return store.get(pathname)
        },
      })
      const picture = await upload()
      const video = await upload(new TextEncoder().encode("\0\0\0\x18ftypisom"), { type: "video/mp4", name: "a.mp4" })
      expect(video.type).toBe("video/mp4")
      const huge = await upload(PNG, { name: "huge.png" })
      await db.run`UPDATE cms_media SET bytes = 1000001 WHERE id = ${huge.id}`
      for (const key of [
        `${video.id}.1.mp4`,
        `${huge.id}.1.png`,
        `${huge.id}.1.raw`,
        picture.id,
        `${picture.id}.2.png`,
      ])
        expect([key, await own.allow(key, eventOf("/"))]).toEqual([key, false])
      expect(gets).toEqual([])
      expect((await api(`/${huge.id}`)).body.url).toEndWith(".1.raw")
      const blob = await own.allow(`${picture.id}.1.png`, eventOf("/"))
      expect(blob).toEqual({
        pathname: expect.stringMatching(`^a/\\.media/${picture.id}\\.`) as string,
        public: true,
      })
      expect((await own.get((blob as { pathname: string }).pathname))?.size).toBe(PNG.length)
    })

    test("a file in the trash is 404 at once and comes back; a delete takes its row, bytes and usage", async () => {
      const file = await upload()
      const path = `/_hamur/cms/media/${file.id}.1.png`
      const pending = await reserve("image/png", PNG.length)
      expect(await outcome(get(`/_hamur/cms/media/${pending.body.id}.1.png`))).toEqual(MISSING)
      expect((await api(`/${file.id}/delete`, { json: {} })).body.message).toBe("photo.png is not in the trash")
      expect((await api(`/${file.id}`, { method: "DELETE" })).body.trashed).toBe(true)
      expect(await outcome(get(path))).toEqual(MISSING)
      expect(await outcome(get(`/_hamur/cms/media/${file.id}`))).toEqual(MISSING)
      expect(await files.images.allow(`${file.id}.1.png`, eventOf("/"))).toBe(false)
      const listed = async (query: string) => (await api<{ items: AdminMedia[] }>(query)).body.items.map(({ id }) => id)
      expect([await listed(""), await listed("?trash=true")]).toEqual([[], [file.id]])
      expect((await api(`/${file.id}`, { method: "PATCH", json: { alt: "x" } })).status).toBe(409)
      expect((await api(`/${file.id}/restore`, { json: {} })).status).toBe(200)
      expect((await get(path)).status).toBe(200)
      await api(`/${file.id}`, { method: "DELETE" })
      expect((await api(`/${file.id}/delete`, { json: {} })).status).toBe(200)
      expect([await held(), await blobs()]).toEqual([PNG.length, []])
      expect((await api(`/${file.id}`)).status).toBe(404)
    })

    test("the bytes of a file deleted for good are found by the sweep when the bucket refused to delete them", async () => {
      const file = await upload()
      await api(`/${file.id}`, { method: "DELETE" })
      const broken: BlobStore = {
        ...store,
        delete: async () => {
          throw new Error("the bucket said no")
        },
      }
      const failing: AdminDeps = { ...deps, media: () => ({ ...deps.media!(), store: broken }) }
      expect((await api(`/${file.id}/delete`, { json: {} }, failing)).status).toBe(200)
      expect([await rows(), (await blobs()).length]).toEqual([0, 1])
      await sweepIn(1)
      expect(await blobs()).toEqual([])
    })

    test("two uploads of one name at once each get a row, also where the client counts the row a conflict leaves as it is", async () => {
      const real = db
      let other: string | undefined
      db = new Proxy(real, {
        get(target, key) {
          if (key === "batch")
            return async (queries: Parameters<Database["batch"]>[0]) => {
              if (other !== undefined) return target.batch(queries)
              db = real
              other = (await reserve("image/png", 10)).body.id
              const [lock, insert, ...rest] = (await target.batch(queries)) as Array<{ changes: number }>
              return [lock, { ...insert, changes: 1 }, ...rest]
            }
          const value: unknown = Reflect.get(target, key, target)
          return typeof value === "function" ? value.bind(target) : value
        },
      })
      const { status, body } = await reserve("image/png", 10).finally(() => (db = real))
      expect(status).toBe(201)
      const stored = await db.sql<{ id: string; name: string }>`SELECT id, name FROM cms_media`
      expect(Object.fromEntries(stored.map(({ id, name }) => [name, id]))).toEqual({
        "photo.png": other!,
        "photo-2.png": body.id,
      })
    })

    test("usage follows what an entry names, in its fields and body, and a used file asks first", async () => {
      const file = await upload()
      const two = await upload(PNG, { name: "two.png" })
      const theirs = await upload(PNG, { site: "b", user: "grace" })
      const uses = async (id: string) => (await api<AdminMediaFile>(`/${id}`)).body.usedBy
      const data = { title: "One", cover: file.id, theirs: theirs.id, none: crypto.randomUUID() }
      await createEntry(writer(), "posts", { id: "one", data, body: ["root", {}, ["img", { src: two.url, alt: "" }]] })
      expect([await uses(file.id), await uses(two.id)]).toEqual([
        [{ collection: "posts", id: "one" }],
        [{ collection: "posts", id: "one" }],
      ])
      expect(Number((await db.first<{ n: number }>`SELECT COUNT(*) AS n FROM cms_media_usage`)!.n)).toBe(2)
      await updateEntry(writer(), "posts", "one", { version: 1, data: { title: "One" } })
      expect([await uses(file.id), await uses(two.id)]).toEqual([[], [{ collection: "posts", id: "one" }]])
      await updateEntry(writer(), "posts", "one", { version: 1, data: { cover: file.id } }).catch(() => {})
      expect(await uses(file.id)).toEqual([])
      await updateEntry(writer(), "posts", "one", { version: 2, body: null, data: { cover: file.id } })
      expect([await uses(file.id), await uses(two.id)]).toEqual([[{ collection: "posts", id: "one" }], []])
      expect(await api(`/${file.id}`, { method: "DELETE" })).toMatchObject({
        status: 409,
        body: { message: "photo.png is used by 1 entry; send confirm: true to move it to the trash" },
      })
      expect((await api(`/${file.id}`, { method: "DELETE", json: { confirm: true } })).status).toBe(200)
      await trashEntry(writer(), "posts", "one", { version: 3 })
      expect((await api(`/${file.id}`)).body.uses).toBe(1)
      await deleteEntry(writer(), "posts", "one", { version: 4 })
      expect((await api(`/${file.id}`)).body.uses).toBe(0)
      expect((await api(`/${file.id}/delete`, { json: {} })).status).toBe(200)
    })

    test("an entry saved between the question and the write keeps the file it names", async () => {
      const save = (id: string, file: AdminMedia) =>
        beforeBatch(() => createEntry(writer(), "posts", { id, data: { title: id, cover: file.id } }))
      const file = await upload()
      save("one", file)
      expect(await api(`/${file.id}`, { method: "DELETE" })).toMatchObject({
        status: 409,
        body: { message: "photo.png is used by 1 entry; send confirm: true to move it to the trash" },
      })
      expect((await api(`/${file.id}`)).body.trashed).toBe(false)
      const two = await upload(PNG, { name: "two.png" })
      await api(`/${two.id}`, { method: "DELETE" })
      save("two", two)
      expect(await api(`/${two.id}/delete`, { json: {} })).toMatchObject({
        status: 409,
        body: { message: "two.png is used by 1 entry; send confirm: true to delete it" },
      })
      expect((await api(`/${two.id}`)).body.trashed).toBe(true)
    })

    test("the library is searched by name, by folder and by kind, and paged, the newest first", async () => {
      for (const name of ["Red.png", "red_one.png", "blue.png"])
        await upload(PNG, { name, folder: name === "blue.png" ? "x/y" : "" })
      const found = async (query: string) =>
        (await api<{ items: AdminMedia[] }>(query)).body.items.map(({ name }) => name).sort()
      expect(await found("?text=RED")).toEqual(["Red.png", "red_one.png"])
      expect(await found("?text=d_")).toEqual(["red_one.png"])
      expect(await found("?text=%25")).toEqual([])
      const named = await upload(PNG, { name: "Émile in a name of more than fifty bytes, as a camera writes.png" })
      for (const text of ["Émile", "ÉMILE", named.name.toUpperCase()])
        expect(await found(`?text=${encodeURIComponent(text)}`)).toEqual([named.name])
      await api(`/${named.id}`, { method: "DELETE" })
      expect(await found("?folder=x/y")).toEqual(["blue.png"])
      expect(await found("?folder=")).toEqual(["Red.png", "red_one.png"])
      expect([await found("?kind=video"), (await found("?kind=image")).length]).toEqual([[], 3])
      expect((await api<{ folders: string[] }>("/folders")).body.folders).toEqual(["x/y"])
      for (let n = 0; n < 50; n++) await db.run`${insertReady(`f${n}`, new Date(Date.UTC(2020, 0, 1 + (n % 10))))}`
      const first = (await api<{ items: AdminMedia[]; nextCursor: string }>("")).body
      const rest = (await api<{ items: AdminMedia[]; nextCursor: string | null }>(`?cursor=${first.nextCursor}`)).body
      expect([first.items.length, rest.items.length, rest.nextCursor]).toEqual([50, 3, null])
      expect(new Set([...first.items, ...rest.items].map(({ id }) => id)).size).toBe(53)
      expect((await api("?cursor=x")).status).toBe(400)
    })

    test("an edit changes the name, folder, alt text and focal point and not the URL", async () => {
      const file = await upload()
      await upload(PNG, { name: "taken.png" })
      const edit = (json: unknown) => api(`/${file.id}`, { method: "PATCH", json })
      const changed = { name: "new.png", folder: "a b", alt: "A cat", focal: { x: 0.25, y: 1 } }
      expect((await edit(changed)).body).toEqual({ ...file, ...changed })
      expect((await edit(changed)).status).toBe(200)
      expect((await edit({ alt: null, focal: null })).body).toMatchObject({ name: "new.png", alt: null, focal: null })
      expect((await edit({ name: "taken.png", folder: "" })).body.message).toBe(
        "taken.png is the name of another file, perhaps one in the trash",
      )
      for (const wrong of [{ focal: { x: 2, y: 0 } }, { focal: { x: 1 } }, { alt: 5 }, { version: 2 }, { key: "x" }])
        expect((await edit(wrong)).status).toBe(400)
    })

    test("an edit of some fields leaves what another request wrote to the others meanwhile", async () => {
      const file = await upload()
      const edit = (json: unknown) => api(`/${file.id}`, { method: "PATCH", json })
      const focal = { x: 0.25, y: 1 }
      beforeBatch(() => edit({ alt: "A cat", name: "cat.png" }))
      expect((await edit({ folder: "blog" })).body).toMatchObject({ name: "cat.png", folder: "blog", alt: "A cat" })
      beforeBatch(() => edit({ folder: "", focal }))
      const changed = { ...file, name: "cat.png", alt: "A dog", focal }
      expect((await edit({ alt: "A dog" })).body).toEqual(changed)
      expect(await edit({})).toEqual({ status: 200, body: changed })
    })

    test("a contributor uploads and lists and changes no file; an author changes them", async () => {
      const file = await upload(PNG, { user: "dee" })
      expect((await api("", { user: "dee" })).status).toBe(200)
      const replaceWith = { upload: file.id, version: 1 }
      const tries = (user: string) =>
        Promise.all([
          api(`/${file.id}`, { user, method: "PATCH", json: { alt: "x" } }),
          api(`/${file.id}`, { user, method: "DELETE" }),
          api(`/${file.id}/replace`, { user, json: replaceWith }),
          api(`/${file.id}/restore`, { user, json: {} }),
          api(`/${file.id}/delete`, { user, json: {} }),
        ]).then((all) => all.map(({ status }) => status))
      expect(await tries("dee")).toEqual([403, 403, 403, 403, 403])
      expect((await api(`/${file.id}`, { user: "cy", method: "PATCH", json: { alt: "x" } })).status).toBe(200)
      expect((await api("", { user: "zoe" })).status).toBe(403)
    })

    test("no file, name, use or byte of one site is another's", async () => {
      const file = await upload()
      const made = await reserve("image/png", PNG.length, { name: "pending.png" })
      const as = { site: "b", user: "grace" }
      expect((await api<{ items: unknown[] }>("", as)).body.items).toEqual([])
      expect((await api<{ items: unknown[] }>("?text=photo", as)).body.items).toEqual([])
      expect((await api<{ folders: unknown[] }>("/folders", as)).body.folders).toEqual([])
      const own = await reserve("image/png", PNG.length, as)
      await store.put(`b/.media/${own.body.id}`, PNG)
      const NONE = (id: string) => [404, `no file "${id}" in the media library of this site`]
      for (const [path, init] of [
        [`/${file.id}`, {}],
        [`/${file.id}`, { method: "PATCH", json: { alt: "x" } }],
        [`/${file.id}`, { method: "DELETE" }],
        [`/${file.id}/replace`, { json: { upload: own.body.id, version: 1 } }],
        [`/${file.id}/restore`, { json: {} }],
        [`/${file.id}/delete`, { json: {} }],
      ] as const) {
        const { status, body } = await api(path, { ...as, ...init })
        expect([path, status, body.message]).toEqual([path, ...NONE(file.id)] as never)
      }
      expect((await api(`/${made.body.id}/complete`, { ...as, json: {} })).status).toBe(404)
      const theirs = await upload(PNG, { ...as, name: "theirs.png" })
      expect((await api(`/${theirs.id}/replace`, { ...as, json: { upload: made.body.id, version: 1 } })).status).toBe(
        404,
      )
      expect(await outcome(get(`/_hamur/cms/media/${file.id}.1.png`, "b"))).toEqual(MISSING)
      const atB = eventOf("/", { site: "b" })
      for (const key of [`${file.id}.1.png`, `a/.media/${file.id}`, `b/.media/${theirs.id}`, theirs.id, "x"])
        expect([key, await files.images.allow(key, atB)]).toEqual([key, false])
      expect(await files.images.allow(`${theirs.id}.1.png`, atB)).toEqual({
        pathname: expect.stringMatching(`^b/\\.media/${theirs.id}\\.`) as string,
        public: true,
      })
      expect([await held("a"), await held("b")]).toEqual([PNG.length * 2, PNG.length * 2])
    })

    test("through the image endpoint: tenant B gets the answer of a missing blob, a new version never the old bytes, and the app's blobs stay its own", async () => {
      const cache = new Map<string, Uint8Array>()
      const endpoint = createImageEndpoint({
        options: { baseURL: "/", widths: [256], domains: [], alias: {} },
        sources: {},
        endpoint: { dev: false, dirs: [], assets: false, maxPixels: 1e6, maxBytes: 1e6, blobPrefix: "/blob/" },
        readSource: async () => undefined,
        readAsset: async () => undefined,
        blob: store,
        stores: [{ prefix: "/_hamur/cms/media/", store: () => files.images }],
        cache: () => ({
          getItemRaw: async (key) => cache.get(key),
          setItemRaw: async (key, value) => void cache.set(key, value),
        }),
        transform: async (bytes) => bytes,
      })
      const ask = async (url: string, site = "a") => {
        const event = eventOf(`/_hamur/image/w_256${url}.webp`, { site })
        const response = await endpoint(event.request, undefined, event)
        return {
          status: response.status,
          bytes: new Uint8Array(await response.arrayBuffer()),
          cached: response.headers.get("cache-control"),
        }
      }
      const textOf = (bytes: Uint8Array) => new TextDecoder().decode(bytes)
      await store.put("a/app.png", OTHER)
      const staged = await reserve("image/png", PNG.length, { name: "staged.png" })
      await store.put(`a/.media/${staged.body.id}`, PNG)
      const file = await upload()
      expect(await ask(file.url)).toEqual({ status: 200, bytes: new Uint8Array(PNG), cached: "public, max-age=3600" })
      const own = (await blobs()).filter((pathname) => pathname !== "a/app.png")
      expect(own).toContain(`a/.media/${staged.body.id}`)
      for (const pathname of own) {
        const answers = [await ask(`/blob/${pathname}`), await ask(`/blob/${pathname.replace(".media", "%2Emedia")}`)]
        expect([pathname, ...answers.map(({ status }) => status)]).toEqual([pathname, 404, 404])
      }
      const refused = await ask(file.url, "b")
      expect([refused.status, textOf(refused.bytes)]).toEqual([404, `image: blob "${file.id}.1.png" not found`])
      const v2 = file.url.replace(".1.png", ".2.png")
      expect((await ask(v2)).status).toBe(404)
      const made = await reserve("image/png", OTHER.length, { name: "new.png" })
      await send(made.body.uploadURL, OTHER, "image/png")
      const { body } = await api(`/${file.id}/replace`, { json: { upload: made.body.id, version: 1 } })
      expect(body.url).toBe(v2)
      expect((await ask(v2)).bytes).toEqual(new Uint8Array(OTHER))
      expect((await ask(file.url)).bytes).toEqual(new Uint8Array(OTHER))
      await api(`/${file.id}`, { method: "DELETE" })
      expect([(await ask(v2)).status, (await ask(file.url)).status]).toEqual([404, 404])
      expect((await ask("/blob/a/app.png")).bytes).toEqual(new Uint8Array(OTHER))
    })

    test("an ended upload whose blob cannot be deleted is tried again an hour on and keeps no other waiting", async () => {
      const stuck = (await reserve("image/png", 10)).body.id
      const other = (await reserve("image/png", 10, { name: "other.png" })).body.id
      const lines: string[] = []
      let failing = true
      const broken: BlobStore = {
        ...store,
        delete: async (paths) => {
          if (failing && paths === `a/.media/${stuck}`) throw new Error("the bucket said no")
          return store.delete(paths)
        },
      }
      const sweep = (seconds: number) =>
        sweepUploads(db, broken, {
          now: new Date(Date.now() + seconds * 1000),
          log: { error: (_error, line) => void lines.push(line) },
        })
      const sweptOf = async (id: string) =>
        Number((await db.first<{ swept: number }>`SELECT swept FROM cms_media_uploads WHERE id = ${id}`)!.swept)
      await sweep(7300)
      expect(lines).toEqual([`cms: the ended upload ${stuck} of site a could not be dropped`])
      expect([await sweptOf(stuck), await sweptOf(other), await held()]).toEqual([0, 1, 0])
      failing = false
      await sweep(7300 + 3500)
      expect(await sweptOf(stuck)).toBe(0)
      await sweep(7300 + 3700)
      expect(await sweptOf(stuck)).toBe(1)
    })

    const owed = async (site = "a") =>
      (
        await db.sql<{
          write_id: string
          rebuild: number | string
        }>`SELECT write_id, rebuild FROM cms_media_writes WHERE tenant_id = ${site}`
      ).map((row) => ({ id: row.write_id, rebuild: Number(row.rebuild) }))
    /** A process that stops once the batch of a change is committed: nothing reaches the queue. */
    const stopped: AdminDeps = { ...deps, announce: async () => {} }
    const staged = async (bytes: Uint8Array, json: Record<string, unknown> = {}) => {
      const { status, body } = await api<{ id: string }>("", {
        json: { name: "new.png", type: "image/png", bytes: bytes.length, ...json },
      })
      expect(status).toBe(201)
      await store.put(`a/.media/${body.id}`, bytes)
      return body.id
    }
    const used = (id: string) =>
      db.run`INSERT INTO cms_media_usage (tenant_id, media_id, collection, entry_id) VALUES ('a', ${id}, 'posts', 'p')`
    /** The rebuild of a static site, and what was asked of it. */
    const rebuildOf = () => {
      const steps: string[] = []
      return {
        steps,
        rebuild: { ask: async () => void steps.push("ask"), post: async () => void steps.push("post") },
      }
    }

    test("a change whose process stopped before the queue is announced by the sweep: the pages are dropped, and the rebuild is asked for once when an entry names the file", async () => {
      mountStorage("cache", memoryDriver())
      try {
        const reader = createMediaReader({ database: () => db, urls: () => createMediaUrls("/", images) })
        const { steps, rebuild } = rebuildOf()
        const file = await upload()
        let renders = 0
        const page = cachedHandler(
          async (event) => {
            renders++
            return JSON.stringify(await reader.one(event, file.id))
          },
          { maxAge: 60 },
        )
        const rendered = async () => {
          await (await runHandler(page, pageOf())).text()
          return renders
        }
        const changes = async (version: number): Promise<Array<[path: string, init: Init]>> => [
          ["", { method: "PATCH", json: { alt: `A cat ${version}` } }],
          ["", { method: "PATCH", json: { focal: { x: 0.25, y: version / 4 } } }],
          ["/replace", { json: { upload: await staged(OTHER, { replaces: file.id }), version } }],
          ["", { method: "DELETE", json: { confirm: true } }],
          ["/restore", { json: {} }],
        ]
        const lost = async (path: string, init: Init, shows: number) => {
          const before = await rendered()
          expect((await api(`/${file.id}${path}`, init, stopped)).status).toBe(200)
          expect(await rendered()).toBe(before)
          expect((await owed()).map((row) => row.rebuild)).toEqual([shows])
          steps.length = 0
          await sweepDue(db, { rebuild })
          await sweepDue(db, { rebuild })
          expect(steps).toEqual(shows ? ["ask", "post"] : [])
          expect(await owed()).toEqual([])
          expect(await rendered()).toBe(before + 1)
        }
        for (const [path, init] of await changes(1)) await lost(path, init, 0)
        await used(file.id)
        for (const [path, init] of await changes(2)) await lost(path, init, 1)
        await lost("", { method: "PATCH", json: { name: "cat.png", folder: "cats" } }, 0)
        await lost("", { method: "PATCH", json: { alt: "A cat 2", focal: { x: 0.25, y: 0.5 } } }, 0)
        await lost("", { method: "PATCH", json: { alt: null } }, 1)
        await lost("", { method: "PATCH", json: { focal: null } }, 1)
      } finally {
        await unmountStorage("cache")
      }
    })

    test("a later change takes the row over and keeps the rebuild an earlier one owes, and a row announced twice asks once", async () => {
      const { steps, rebuild } = rebuildOf()
      const written: MediaAnnouncement[] = []
      const queued: AdminDeps = {
        ...deps,
        announce: async (announcement) => {
          if ("media" in announcement) written.push(announcement)
        },
      }
      const file = await upload()
      await used(file.id)
      await api(`/${file.id}`, { method: "PATCH", json: { alt: "A cat" } }, queued)
      await api(`/${file.id}`, { method: "PATCH", json: { name: "cat.png" } }, queued)
      const [first, second] = written as [MediaAnnouncement, MediaAnnouncement]
      expect(await owed()).toEqual([{ id: second.media, rebuild: 1 }])
      await announceMedia(db, first, rebuild)
      expect(steps).toEqual([])
      expect(await owed()).toEqual([{ id: second.media, rebuild: 1 }])
      await announceMedia(db, { tenant: "b", media: second.media }, rebuild)
      expect(await owed()).toHaveLength(1)
      await announceMedia(db, second, rebuild)
      await announceMedia(db, second, rebuild)
      await sweepDue(db, { rebuild })
      expect(steps).toEqual(["ask", "post"])
      expect(await owed()).toEqual([])
    })

    test("an alt text another request changed meanwhile owes the rebuild by what the row holds at the write", async () => {
      const file = await upload()
      await used(file.id)
      await api(`/${file.id}`, { method: "PATCH", json: { alt: "A cat" } })
      beforeBatch(() => api(`/${file.id}`, { method: "PATCH", json: { alt: "A dog" } }))
      expect((await api(`/${file.id}`, { method: "PATCH", json: { alt: "A cat" } }, stopped)).body.alt).toBe("A cat")
      expect((await owed()).map((row) => row.rebuild)).toEqual([1])
    })

    test("a refused change, an upload, a cancel and a delete leave nothing to announce", async () => {
      const file = await upload()
      await used(file.id)
      const taken = await staged(OTHER, { replaces: file.id })
      const refused: Array<[path: string, init: Init, status: number]> = [
        ["/replace", { json: { upload: taken, version: 9 } }, 409],
        ["", { method: "DELETE", json: {} }, 409],
        ["/restore", { json: {} }, 409],
        ["", { method: "PATCH", json: { focal: { x: 2, y: 0 } } }, 400],
      ]
      for (const [path, init, status] of refused)
        expect((await api(`/${file.id}${path}`, init, stopped)).status).toBe(status)
      beforeBatch(() => api(`/${file.id}`, { method: "DELETE", json: { confirm: true } }))
      expect((await api(`/${file.id}`, { method: "PATCH", json: { alt: "Late" } }, stopped)).status).toBe(409)
      expect((await api(`/${await staged(PNG)}/complete`, { json: {} }, stopped)).status).toBe(200)
      expect((await api(`/${await staged(PNG)}/cancel`, { json: {} }, stopped)).status).toBe(200)
      expect((await api(`/${file.id}/delete`, { json: { confirm: true } }, stopped)).status).toBe(200)
      expect(await owed()).toEqual([])
    })

    if (dialect !== "sqlite")
      test("a change of a file and a save that names it, or two saves, wait for each other and never deadlock", async () => {
        /** A second connection whose batches stop before their first statement that starts with `text`, until `go`. */
        const stopsAt = (text: string) => {
          let reach!: () => void
          let go!: () => void
          const reached = new Promise<void>((resolve) => (reach = resolve))
          const gone = new Promise<void>((resolve) => (go = resolve))
          const other = createDatabase("stopped", dialect, async () => {
            const connector = await open()
            return {
              ...connector,
              transaction: (fn) =>
                connector.transaction((session) =>
                  fn({
                    ...session,
                    async run(statement, params) {
                      if (statement.startsWith(text)) {
                        reach()
                        await gone
                      }
                      return session.run(statement, params)
                    },
                  }),
                ),
            }
          })
          return { other, reached, go }
        }
        /** Runs `first` up to `text`, starts `second`, and lets both end. */
        const beside = async (
          text: string,
          first: (other: Database) => Promise<unknown>,
          second: () => Promise<unknown>,
        ) => {
          const { other, reached, go } = stopsAt(text)
          try {
            const one = first(other)
            await Promise.race([reached, one.then(() => Promise.reject(new Error(`no statement starts with ${text}`)))])
            const two = second()
            await Bun.sleep(300)
            go()
            const ended = await Promise.allSettled([one, two])
            expect(ended.map((end) => (end.status === "rejected" ? String(end.reason) : end.status))).toEqual([
              "fulfilled",
              "fulfilled",
            ])
          } finally {
            go()
            await other.close()
          }
        }
        const ok = async (path: string, init: Init, over: Database = db) =>
          expect((await api(path, init, { ...deps, db: () => over })).status).toBe(200)
        const trash: Init = { method: "DELETE", json: { confirm: true } }
        const create = (id: string, file: AdminMedia, over: Database = db) =>
          createEntry({ ...writer(), db: over }, "posts", { id, data: { title: id, cover: file.id } })
        const save = (version: number, file: AdminMedia, over: Database) =>
          updateEntry({ ...writer(), db: over }, "posts", "one", { version, data: { title: "One", cover: file.id } })
        const uses = async (file: AdminMedia) => (await api(`/${file.id}`)).body.uses
        const USAGE = "INSERT INTO cms_media_usage"

        const file = await upload()
        await beside(
          "UPDATE cms_media SET",
          (other) => ok(`/${file.id}`, trash, other),
          () => create("one", file),
        )
        expect(await uses(file)).toBe(1)
        await ok(`/${file.id}/restore`, { json: {} })
        await beside(
          USAGE,
          (other) => save(1, file, other),
          () => ok(`/${file.id}`, trash),
        )
        expect(await uses(file)).toBe(1)
        await beside(
          USAGE,
          (other) => save(2, file, other),
          () => ok(`/${file.id}/delete`, { json: { confirm: true } }),
        )
        const next = await upload()
        await beside(
          USAGE,
          (other) => create("two", next, other),
          () => create("three", next),
        )
        expect(await uses(next)).toBe(2)

        const late = await upload()
        await beside(
          USAGE,
          (other) => create("four", late, other),
          async () => expect((await api(`/${late.id}`, { method: "DELETE" })).status).toBe(409),
        )
        expect((await api(`/${late.id}`)).body).toMatchObject({ uses: 1, trashed: false })
      })

    test("a queue that refuses the announce leaves the change and its row", async () => {
      const file = await upload()
      const refusing: AdminDeps = {
        ...deps,
        announce: async () => {
          throw new Error("the queue is down")
        },
      }
      const changed = await api(`/${file.id}`, { method: "PATCH", json: { alt: "A cat" } }, refusing)
      expect([changed.status, changed.body.alt]).toEqual([200, "A cat"])
      expect(await owed()).toHaveLength(1)
      await sweepDue(db)
      expect(await owed()).toEqual([])
    })

    test("a sweep takes no ended upload once its time is over", async () => {
      await reserve("image/png", 10)
      const now = new Date(Date.now() + 7_300_000)
      await sweepUploads(db, store, { now, until: Date.now() })
      expect([await rows(), await held()]).toEqual([1, 10])
      await sweepUploads(db, store, { now, until: Date.now() + 60_000 })
      expect([await rows(), await held()]).toEqual([0, 0])
    })

    test("useMedia gives a page what it renders, and null for what no visitor of the site may read", async () => {
      const reader = createMediaReader({ database: () => db, urls: () => createMediaUrls("/docs/", images) })
      const use = (id: string | null | undefined, site = "a") => reader.one(pageOf(site), id)
      const picture = await upload()
      const base = {
        url: `/docs/_hamur/cms/media/${picture.id}.1.png`,
        alt: "",
        width: 8,
        height: 4,
        type: "image/png",
        position: "50% 50%",
      }
      expect(await use(picture.id)).toEqual(base)
      await api(`/${picture.id}`, { method: "PATCH", json: { alt: "A cat", focal: { x: 0.3, y: 0.12345 } } })
      expect(await use(picture.id)).toEqual({ ...base, alt: "A cat", position: "30% 12.35%" })
      for (const [name, type, text, extension] of [
        ["a.mp4", "video/mp4", "\0\0\0\x18ftypisom", "mp4"],
        ["a.pdf", "application/pdf", "%PDF-1.7", "pdf"],
      ] as const) {
        const file = await upload(new TextEncoder().encode(text), { type, name })
        const url = `/docs/_hamur/cms/media/${file.id}.1.${extension}`
        expect(await use(file.id)).toStrictEqual({ url, alt: "", type, position: "50% 50%" })
      }
      const theirs = await upload(PNG, { site: "b", user: "grace" })
      const pending = await reserve("image/png", PNG.length, { name: "pending.png" })
      const trashed = await upload(PNG, { name: "trashed.png" })
      await api(`/${trashed.id}`, { method: "DELETE" })
      for (const id of [theirs.id, pending.body.id, trashed.id, crypto.randomUUID(), "x\0", "", null, undefined])
        expect([id, await use(id)]).toEqual([id, null])
      expect((await use(theirs.id, "b"))?.type).toBe("image/png")
    })

    test("the calls of one request share one query, and an empty field reads nothing", async () => {
      const ids = await Promise.all([1, 2, 3].map(async (n) => (await upload(PNG, { name: `${n}.png` })).id))
      let queries = 0
      const counted = new Proxy(db, {
        get(target, key) {
          if (key === "sql") queries++
          const value: unknown = Reflect.get(target, key, target)
          return typeof value === "function" ? value.bind(target) : value
        },
      })
      const reader = createMediaReader({ database: () => counted, urls: () => createMediaUrls("/", images) })
      const event = pageOf()
      const others = Array.from({ length: 150 }, () => crypto.randomUUID())
      const found = await Promise.all([...ids, ...ids, ...others].map((id) => reader.one(event, id)))
      expect([queries, found.filter(Boolean).length]).toEqual([1, 6])
      await reader.one(event, ids[0])
      expect(queries).toBe(2)
      expect(await Promise.all([reader.one(event, null), reader.one(event, "")])).toEqual([null, null])
      expect(queries).toBe(2)
    })

    test("a cached page shows an alt text, a focal point, a replace, a trash and a restore at the next request", async () => {
      mountStorage("cache", memoryDriver())
      try {
        const reader = createMediaReader({ database: () => db, urls: () => createMediaUrls("/", images) })
        const file = await upload()
        let renders = 0
        const page = cachedHandler(
          async (event) => {
            renders++
            return JSON.stringify(await reader.one(event, file.id))
          },
          { maxAge: 60 },
        )
        const shown = async () => {
          const event = pageOf()
          const text = await (await runHandler(page, event)).text()
          expect(answerTags(event)).toContain("cms:a:media")
          return JSON.parse(text) as { alt: string; url: string; position: string } | null
        }
        expect(await shown()).toMatchObject({ alt: "", url: file.url })
        await upload(PNG, { name: "unrelated.png" })
        await shown()
        expect(renders).toBe(1)
        await api(`/${file.id}`, { method: "PATCH", json: { alt: "A cat" } })
        expect((await shown())?.alt).toBe("A cat")
        await api(`/${file.id}`, { method: "PATCH", json: { focal: { x: 0, y: 1 } } })
        expect((await shown())?.position).toBe("0% 100%")
        const made = await reserve("image/png", OTHER.length, { name: "new.png" })
        await send(made.body.uploadURL, OTHER, "image/png")
        await api(`/${file.id}/replace`, { json: { upload: made.body.id, version: 1 } })
        expect((await shown())?.url).toBe(`/_hamur/cms/media/${file.id}.2.png`)
        await api(`/${file.id}`, { method: "DELETE" })
        expect(await shown()).toBeNull()
        await api(`/${file.id}/restore`, { json: {} })
        expect((await shown())?.alt).toBe("A cat")
      } finally {
        await unmountStorage("cache")
      }
    })

    test("a page cached before an upload ended shows the file after it, and a page that misses none is not made again", async () => {
      mountStorage("cache", memoryDriver())
      try {
        const reader = createMediaReader({ database: () => db, urls: () => createMediaUrls("/", images) })
        const kept = await upload()
        const renders: string[] = []
        const page = cachedHandler(
          async (event) => {
            const id = event.url.pathname.split("/").at(-1)!
            renders.push(id)
            return JSON.stringify(await reader.one(event, id))
          },
          { maxAge: 60 },
        )
        const shown = async (id: string) =>
          JSON.parse(await (await runHandler(page, atSite(createEvent(new Request(`${SITE}/page/${id}`))))).text()) as {
            url: string
          } | null
        const { id, uploadURL } = (await reserve("image/png", PNG.length, { name: "late.png" })).body
        expect([(await shown(kept.id))?.url, await shown(id), await shown(id)]).toEqual([kept.url, null, null])
        expect(renders).toEqual([kept.id, id])
        await send(uploadURL, PNG, "image/png")
        expect((await api(`/${id}/complete`, { json: {} })).status).toBe(200)
        expect((await shown(id))?.url).toBe(`/_hamur/cms/media/${id}.1.png`)
        await shown(kept.id)
        expect(renders).toEqual([kept.id, id, id])
      } finally {
        await unmountStorage("cache")
      }
    })

    test("a cached page shows the current file of an entry's body, and the edit drops the library's tag alone", async () => {
      mountStorage("cache", memoryDriver())
      try {
        const reader = createMediaReader({ database: () => db, urls: () => createMediaUrls("/", images) })
        const entries = createEntryStore({
          database: () => db,
          request: async (event) => ({ tenant: "a", drafts: false, now: new Date(), event }),
          app: { posts: { type: "data" } },
          media: (event) => ({ baseURL: "/", read: (ids) => reader.files(event!, ids) }),
        })
        const file = await upload()
        const body = ["root", {}, ["img", { src: `/_hamur/cms/media/${file.id}`, alt: "" }]]
        await createEntry(writer(), "posts", { id: "one", data: { title: "One" }, body })
        const now = new Date(Date.now() - 1000)
        await db.run`UPDATE cms_entries SET status = 'published', published_at = ${now} WHERE tenant_id = 'a' AND id = 'one'`
        const page = cachedHandler(
          async (event) => JSON.stringify(await entries.query(appGrant("posts"), { select: ["body"] }, event)),
          { maxAge: 60 },
        )
        const shown = async () => {
          const event = pageOf()
          const text = await (await runHandler(page, event)).text()
          expect(answerTags(event)).toContain("cms:a:media")
          return (JSON.parse(text) as Array<{ body: unknown[] }>)[0]!.body[2]
        }
        const picture = { src: file.url, alt: "", width: 8, height: 4, loading: "lazy", decoding: "async" }
        expect(await shown()).toEqual(["img", picture])
        await api(`/${file.id}`, { method: "PATCH", json: { alt: "A cat" } })
        expect(await shown()).toEqual(["img", { ...picture, alt: "A cat" }])
        await api(`/${file.id}`, { method: "DELETE", json: { confirm: true } })
        expect(await shown()).toEqual(["html", {}])
      } finally {
        await unmountStorage("cache")
      }
    })

    test("a query fills in a block's file by the schema the store is given, after the check read its id, and an entry read to edit it keeps what is stored, in the trash too", async () => {
      const reader = createMediaReader({ database: () => db, urls: () => createMediaUrls("/", images) })
      const checked: unknown[] = []
      const entries = createEntryStore({
        database: () => db,
        request: async (event) => ({ tenant: "a", drafts: true, now: new Date(), event }),
        app: { posts: { type: "data" } },
        check: async (_tenant, _collection, rows) => {
          checked.push(...rows.map((row) => (row as { body?: unknown }).body))
          return [...rows]
        },
        media: (event) => ({
          baseURL: "/",
          read: (ids) => reader.files(event!, ids),
          schemaOf: (tag) => (tag === "hero" ? HERO : undefined),
        }),
      })
      const file = await upload()
      const reference = `/_hamur/cms/media/${file.id}`
      const body = ["root", {}, ["hero", { cover: file.id }], ["img", { src: reference, alt: "" }]]
      const blocks = { list: [{ name: "hero", schema: HERO, props: ["cover"] }], schemas: { hero: anyProps } }
      await createEntry({ ...writer(), blocks }, "posts", { id: "one", data: { title: "One" }, body })
      const shown = async () =>
        ((await entries.query(appGrant("posts"), { select: ["body"] }, pageOf())) as Array<{ body?: unknown }>)[0]!.body
      expect(await shown()).toMatchObject(["root", {}, ["hero", { cover: file.url }], ["img", { src: file.url }]])
      expect(checked).toEqual([body])
      await api(`/${file.id}`, { method: "DELETE", json: { confirm: true } })
      expect(await shown()).toEqual(["root", {}, ["hero", { cover: reference }], ["html", {}]])
      const read = await readEntry(db, "a", "posts", "one")
      expect(read?.entry.body).toEqual(body)
      await updateEntry(writer(), "posts", "one", { version: 1, data: { title: "Two" }, body: read!.entry.body })
      await api(`/${file.id}/restore`, { json: {} })
      expect(await shown()).toMatchObject(["root", {}, ["hero", { cover: file.url }], ["img", { src: file.url }]])
    })

    test("a prerendered page that reads the library is refused, and a static build's hands each URL to the prerender", async () => {
      const file = await upload()
      const options = { database: () => db, urls: () => createMediaUrls("/") }
      const request = () => markPrerender(new Request(`${SITE}/about`))
      await expect(createMediaReader(options).one(createEvent(request()), file.id)).rejects.toThrow(
        "/about was prerendered and read the media library; a prerendered file never shows a change; remove prerender from its route rule or use swr",
      )
      const asked = request()
      const routes = collectPrerenderRoutes(asked)
      const { url } = (await createMediaReader({ ...options, isStatic: true }).one(
        atSite(createEvent(asked)),
        file.id,
      ))!
      expect(routes).toEqual([url])
    })

    test("GET /api/_cms/media answers each id asked for, and lists nothing", async () => {
      const answer = createMediaApi(createMediaReader({ database: () => db, urls: () => createMediaUrls("/", images) }))
      const ask = async (query: string) => {
        const event = atSite(createEvent(new Request(`${SITE}/api/_cms/media${query}`)))
        const response = await answer(event)
        return [response.status, await response.json()]
      }
      const file = await upload()
      const theirs = await upload(PNG, { site: "b", user: "grace" })
      expect(await ask(`?id=${file.id}&id=${theirs.id}`)).toEqual([
        200,
        {
          [file.id]: { url: file.url, alt: "", width: 8, height: 4, type: "image/png", position: "50% 50%" },
          [theirs.id]: null,
        },
      ])
      expect(await ask("")).toEqual([400, { message: "id must be given 1 to 100 times (got 0)" }])
      expect(await ask(`?${Array.from({ length: 101 }, (_, n) => `id=${n}`).join("&")}`)).toEqual([
        400,
        { message: "id must be given 1 to 100 times (got 101)" },
      ])
      expect(await ask("?id=x&page=2")).toEqual([
        400,
        { message: 'the media library has no parameter "page"; it takes id' },
      ])
    })
  })
}

test("a PNG whose pixels start past the bytes read may move, so it is served as it is", () => {
  const head = new Uint8Array(PNG.subarray(0, 41))
  expect(isAnimated(PNG, "image/png")).toBe(false)
  head.set([0, 1, 0, 0, ...new TextEncoder().encode("iCCP")], 33)
  expect(isAnimated(head, "image/png")).toBe(true)
})

test("an SVG is told by its root element, not by one inside a page", () => {
  const typeOf = (text: string) => sniffMedia(new TextEncoder().encode(text))
  const doctype =
    '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [<!ENTITY a "b">]>'
  for (const text of [
    "<svg/>",
    '\ufeff \n<svg xmlns="http://www.w3.org/2000/svg"></svg>',
    '<s:svg xmlns:s="http://www.w3.org/2000/svg"/>',
    `<?xml version="1.0"?>\n<!-- <html> -->\n${doctype}\n<?style a?><svg >`,
  ])
    expect([text, typeOf(text)]).toEqual([text, "image/svg+xml"])
  for (const text of [
    "<!doctype html><html><body><svg></svg></body></html>",
    '<?xml version="1.0"?><!-- <svg> --><feed><svg/></feed>',
    "<!-- <svg>",
    "<svgs/>",
    "text <svg/>",
    "<!---->".repeat(9000),
  ])
    expect(typeOf(text)).toBeUndefined()
})

/** A finished file of the site `a` that no blob backs, for a list. */
const insertReady = (id: string, at: Date) =>
  statement(
    (bind, dialect) =>
      `INSERT INTO cms_media (tenant_id, id, ${dialect === "mysql" ? "`key`" : '"key"'}, name, type, bytes, status, created_at) VALUES ('a', ${bind(id)}, ${bind(id)}, ${bind(id)}, 'image/gif', 1, 'ready', ${bind(at)})`,
  )

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
suite("d1", "sqlite", () =>
  openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
)
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_cms_media")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_media")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)
