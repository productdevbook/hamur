import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { cachedHandler } from "../../../hamur/src/server/cache.ts"
import { configureAppKey } from "../../../hamur/src/server/crypto/app-key.ts"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, useStorage } from "../../../hamur/src/server/storage/index.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate, type Migration } from "../../../db/src/runtime/migrate.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import { createStore } from "../../../content/src/runtime/store.ts"
import { queryStore } from "../../../content/src/runtime/query.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import type { ContentEntry } from "@hamur/content"
import type { HamurEvent } from "hamur/server"
import { defineListener, setAppEvents } from "../../../hamur/src/server/app-events.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import cmsEvents, { type CmsEntryEvent, type CmsUsageEvent } from "../events.ts"
import { createEntryStore } from "./entries.ts"
import { FILE_CHANGED, FILE_HASH, fileHash, mixedState } from "./mixed.ts"
import {
  announceEntry,
  archiveEntry,
  bindJson,
  createEntry,
  deleteEntry,
  dropEdit,
  publishEntry,
  rescheduleEntry,
  restoreEntry,
  reviewEntry,
  runDue,
  statement,
  sweepDue,
  trashEntry,
  unpublishEntry,
  updateEntry,
  type Announcement,
  type Writer,
} from "./publish.ts"
import { keptBody, listenersId } from "./listeners.ts"
import { createRebuild } from "./rebuild.ts"
import { listRevisions } from "./revisions.ts"
import { dropOldWebhooks, keepRetry } from "./retries.ts"
import { checkWebhooks, createWebhooks, type EntryWebhook, type Notify, type Webhook } from "./webhooks.ts"
import { announceMedia } from "./media-writes.ts"
import { announceMenus } from "./menus.ts"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"

const md = (words: string) => ["root", {}, ["p", {}, words]]

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const CHANGED = (from: number, now: number) =>
  `This entry changed since you opened it (version ${from}, now ${now}). Reload to see the changes.`

const doc = (id: string, title: string, text: string) =>
  ({
    collection: "docs",
    id,
    stem: id,
    extension: "md",
    path: `/${id}`,
    title,
    body: { type: "root", children: [{ type: "paragraph", children: [{ type: "text", value: text }] }] },
  }) as unknown as ContentEntry
let docFiles: ContentEntry[] = []

const store = createStore(
  {
    posts: { type: "page", expose: true, store: "db" },
    docs: { type: "page", expose: true, mixed: true, load: async () => ({ default: docFiles }) },
  },
  { cache: false },
)

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: { status?: number; message: string }) => ({ status: error.status, message: error.message }),
  )

const emitted: Array<[string, CmsEntryEvent]> = []
/** What the listeners do with an event before it counts as emitted. */
let listen: (event: CmsEntryEvent) => void | Promise<void> = () => {}
const refuse = () => {
  throw new Error("the listener failed")
}
const told: CmsUsageEvent[] = []
let tell: (event: CmsUsageEvent) => void = (event) => void told.push(event)
setAppEvents({
  events: [async () => ({ default: cmsEvents })],
  listeners: [
    ...(["cms.published", "cms.unpublished"] as const).map((on) => ({
      name: on.replace(".", "-"),
      on,
      queue: false,
      load: async () => ({
        default: defineListener({
          on,
          run: async (payload) => {
            await listen(payload as CmsEntryEvent)
            emitted.push([on, payload as CmsEntryEvent])
          },
        }),
      }),
    })),
    {
      name: "cms-usage",
      on: "cms.usage",
      queue: false,
      load: async () => ({
        default: defineListener({ on: "cms.usage", run: (payload) => tell(payload as CmsUsageEvent) }),
      }),
    },
  ],
})

async function migrationsOf(dialect: Dialect): Promise<Migration[]> {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

function suite(
  name: string,
  dialect: Dialect,
  open: () => Connector | Promise<Connector>,
  options: { skip?: string; batches?: number[]; exec?: boolean } = {},
) {
  describe.skipIf(options.skip !== undefined)(options.skip ? `${name} (skipped: ${options.skip})` : name, () => {
    let db: Database
    const announced: Announcement[] = []
    let tenant = ""
    let seq = 0
    const writer = (now = new Date(), announce?: Writer["announce"]): Writer => ({
      db,
      tenant,
      user: "ada",
      now,
      announce: announce ?? (async (announcement) => void announced.push(announcement)),
    })
    const allTables = async () =>
      (await migrationsOf(dialect)).flatMap(({ sql }) => [...sql.matchAll(/^create table (\w+)/gm)].map((m) => m[1]!))
    const drop = async () => {
      for (const table of [...(await allTables()), "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      const files = await migrationsOf(dialect)
      if (options.exec) for (const file of files) await db.exec(file.sql)
      else await migrate(db, files)
      mountStorage("cache", memoryDriver())
      mountStorage("data", memoryDriver())
      mountStorage("publish-answers", memoryDriver())
    })

    afterAll(async () => {
      if (dialect !== "sqlite") await drop()
      await db.close()
    })

    beforeEach(async () => {
      listen = () => {}
      await db.run`delete from cms_retries`
      tenant = `t${++seq}`
      announced.length = 0
      emitted.length = 0
      docFiles = [doc("intro", "Intro", "Welcome"), doc("setup", "Setup", "Install")]
    })

    const row = (id: string) =>
      db.first<{
        status: string
        version: number | string
        announced_version: number | string
        trashed_at: unknown
      }>`select status, version, announced_version, trashed_at from cms_entries where tenant_id = ${tenant} and id = ${id}`
    const revisions = async (id: string) =>
      (
        await db.sql<{
          version: number | string
          entry: unknown
        }>`select version, entry from cms_revisions where tenant_id = ${tenant} and entry_id = ${id} order by version`
      ).map(({ version, entry }) => ({
        version: Number(version),
        entry: (typeof entry === "string" ? JSON.parse(entry) : entry) as Record<string, unknown>,
      }))
    const audit = async (id: string) =>
      (
        await db.sql<{
          action: string
          version: number | string
          user_id: string | null
        }>`select action, version, user_id from cms_audit where tenant_id = ${tenant} and entry_id = ${id} order by version, at, id`
      ).map(({ action, version, user_id }) => [action, Number(version), user_id])
    /** A run of `cms:due`, `minutes` from now. */
    const due = async (minutes: number, ...more: [Parameters<typeof runDue>[1]?]) => {
      setSystemTime(new Date(Date.now() + minutes * MINUTE))
      try {
        await useStorage("data").removeItem("lock:cms:due")
        await runDue(db, ...more)
      } finally {
        setSystemTime()
      }
    }
    const owed = async () =>
      (
        await db.sql<{
          tenant_id: string
          what: string
          attempts: number | string
        }>`select tenant_id, what, attempts from cms_retries order by tenant_id, what`
      ).map(({ tenant_id, what, attempts }) => [tenant_id, what, Number(attempts)])
    const post = (id: string, title = id) => ({ id, path: `/${id}`, data: { title }, body: ["root", {}] })
    /** The ids of posts a fresh render of the tenant reads at `now`. */
    const visible = async (now = new Date()) => {
      setDbStore(createEntryStore({ database: () => db, request: async () => ({ tenant, drafts: false, now }) }))
      const found = (await queryStore(store, "posts", { order: [["id", "ASC"]] })) as Array<{ id: string }>
      return found.map(({ id }) => id)
    }
    const mixedWriter = (maxRows = 5000): Writer => ({
      ...writer(),
      mixed: { maxRows, files },
    })
    const files = async (collection: string) => (collection === "docs" ? docFiles : undefined)
    /** Announces each write of a file entry at once, its events to `tell`. */
    const announcingFiles = (tell?: (body: EntryWebhook) => Promise<void>): Writer => ({
      ...mixedWriter(),
      announce: (announcement) => announceEntry(db, announcement, { files, webhooks: tell }),
    })
    /** The entries of docs a fresh render of the tenant reads, files and rows merged. */
    const docs = async (drafts = false) => {
      setDbStore(createEntryStore({ database: () => db, request: async () => ({ tenant, drafts, now: new Date() }) }))
      return (await queryStore(store, "docs", { order: [["id", "ASC"]] })) as Array<Record<string, unknown>>
    }
    const docRow = async (id: string) => {
      const found = await db.first<{
        data: unknown
        body: unknown
        hidden: number | string
        status: string
        version: number | string
      }>`select data, body, hidden, status, version from cms_entries where tenant_id = ${tenant} and collection = 'docs' and id = ${id}`
      if (!found) return undefined
      const json = (value: unknown) => (dialect === "sqlite" && typeof value === "string" ? JSON.parse(value) : value)
      return {
        data: json(found.data) as Record<string, unknown>,
        body: json(found.body),
        hidden: Number(found.hidden),
        status: found.status,
        version: Number(found.version),
      }
    }

    test("a save of a file entry in a mixed collection stores only what it changes and the file's hash, its first save at version 0", async () => {
      const [intro] = docFiles as [ContentEntry]
      expect(await updateEntry(mixedWriter(), "docs", "intro", { version: 0, data: { title: "Start here" } })).toEqual({
        version: 1,
        state: { state: "file, edited" },
      })
      expect(await docRow("intro")).toMatchObject({
        data: { title: "Start here", [FILE_HASH]: await fileHash(intro) },
        body: null,
        hidden: 0,
        status: "draft",
      })
      expect(
        await failure(updateEntry(mixedWriter(), "docs", "intro", { version: 0, data: { title: "Lost" } })),
      ).toEqual({ status: 409, message: CHANGED(0, 1) })
      const body = md("Edited")
      expect(await updateEntry(mixedWriter(), "docs", "intro", { version: 1, body })).toEqual({
        version: 2,
        state: { state: "file, edited" },
      })
      expect(await docRow("intro")).toMatchObject({ data: { title: "Start here" }, body })
      expect(await docs(true)).toEqual([
        expect.objectContaining({ id: "intro", title: "Start here", body }),
        expect.objectContaining({ id: "setup", title: "Setup" }),
      ])
      expect((await docs()).map(({ title }) => title)).toEqual(["Intro", "Setup"])
      await publishEntry(writer(), "docs", "intro", { version: 2 })
      expect((await docs()).map(({ title }) => title)).toEqual(["Start here", "Setup"])
      expect(await failure(createEntry(mixedWriter(), "docs", { id: "setup", data: {} }))).toEqual({
        status: 409,
        message: "docs/setup exists already",
      })
    })

    test("a save over a file that changed under the edit writes the file's hash again, so the note goes", async () => {
      await updateEntry(mixedWriter(), "docs", "intro", { version: 0, data: { title: "Start here" } })
      docFiles = [doc("intro", "Introduction", "Welcome"), doc("setup", "Setup", "Install")]
      const [intro] = docFiles as [ContentEntry]
      const stored = (await docRow("intro"))!
      expect(await mixedState(intro, { id: "intro", data: stored.data, hidden: false })).toEqual({
        state: "file, edited",
        note: FILE_CHANGED,
      })
      expect(
        await updateEntry(mixedWriter(), "docs", "intro", { version: 1, data: { title: "Start here", order: 1 } }),
      ).toEqual({
        version: 2,
        state: { state: "file, edited" },
      })
      expect((await docRow("intro"))!.data).toEqual({
        title: "Start here",
        order: 1,
        [FILE_HASH]: await fileHash(intro),
      })
    })

    test("a save of a file entry drops the fields its data leaves out and keeps the body and what the build derived", async () => {
      docFiles = [{ ...doc("intro", "Intro", "Welcome"), description: "Old", stem: "intro" } as ContentEntry]
      await updateEntry(mixedWriter(), "docs", "intro", { version: 0, data: { title: "Intro" } })
      expect((await docRow("intro"))!.data).toEqual({ description: null, [FILE_HASH]: await fileHash(docFiles[0]!) })
      await updateEntry(mixedWriter(), "docs", "intro", { version: 1, body: md("Other") })
      await publishEntry(writer(), "docs", "intro", { version: 2 })
      expect(await docs()).toEqual([
        expect.objectContaining({ id: "intro", title: "Intro", description: null, stem: "intro", body: md("Other") }),
      ])
    })

    test("a body cleared in a save of a file entry is stored empty and no longer the file's", async () => {
      await updateEntry(mixedWriter(), "docs", "intro", { version: 0, body: null })
      expect((await docRow("intro"))!.body).toEqual(["root", {}])
      expect((await docs(true))[0]).toMatchObject({ id: "intro", title: "Intro", body: ["root", {}] })
      await updateEntry(mixedWriter(), "docs", "intro", { version: 1, data: { title: "Start here" } })
      expect((await docs(true))[0]).toMatchObject({ title: "Start here", body: ["root", {}] })
    })

    /** A body written past the CMS, which its own saves refuse. */
    const putString = (id: string) =>
      db.run`${statement((bind, dialect) => `UPDATE cms_entries SET body = ${bindJson(bind, dialect, "Plain text")} WHERE tenant_id = ${bind(tenant)} AND id = ${bind(id)}`)}`

    test("a file entry of a mixed collection whose body is a string saves again and reads back as that string", async () => {
      await updateEntry(mixedWriter(), "docs", "intro", { version: 0, body: md("Other") })
      await putString("intro")
      expect(await updateEntry(mixedWriter(), "docs", "intro", { version: 1, data: { title: "Start here" } })).toEqual({
        version: 2,
        state: { state: "file, edited" },
      })
      expect(await docRow("intro")).toMatchObject({ data: { title: "Start here" }, body: "Plain text" })
      expect(await docs(true)).toEqual([
        expect.objectContaining({ id: "intro", title: "Start here", body: "Plain text" }),
        expect.objectContaining({ id: "setup", title: "Setup" }),
      ])
      await createEntry(writer(), "posts", { id: "note", path: "/note", data: { title: "Note" }, body: ["root", {}] })
      await putString("note")
      await publishEntry(writer(), "posts", "note", { version: 1 })
      expect(await queryStore(store, "posts", {})).toEqual([
        expect.objectContaining({ id: "note", body: "Plain text" }),
      ])
    })

    test("a delete of a file entry in a mixed collection writes its hidden row, gone at once; the file stays", async () => {
      const [intro] = docFiles as [ContentEntry]
      expect(await trashEntry(mixedWriter(), "docs", "intro", { version: 0 })).toEqual({ version: 1 })
      expect(await docRow("intro")).toMatchObject({
        data: { [FILE_HASH]: await fileHash(intro) },
        body: null,
        hidden: 1,
        status: "published",
      })
      expect((await docs()).map(({ id }) => id)).toEqual(["setup"])
      expect(docFiles.map(({ id }) => id)).toEqual(["intro", "setup"])
      expect((await audit("intro")).map(([action]) => action)).toEqual(["hide"])
      expect(
        await failure(updateEntry(mixedWriter(), "docs", "intro", { version: 1, data: { title: "Back" } })),
      ).toEqual({ status: 404, message: "docs/intro does not exist" })
      await updateEntry(mixedWriter(), "docs", "setup", { version: 0, data: { title: "Install it" } })
      expect(await trashEntry(mixedWriter(), "docs", "setup", { version: 1 })).toEqual({ version: 2 })
      expect(await docRow("setup")).toMatchObject({ data: { [FILE_HASH]: expect.any(String) }, hidden: 1 })
      expect(await docs()).toEqual([])
    })

    test("a write that adds a row to a mixed collection past cms.mixed.maxRows is 403; one over a row it holds is not", async () => {
      const full = "docs holds at most 2 edited entries; drop some edits or move the collection to the database"
      await createEntry(mixedWriter(2), "docs", { id: "own", path: "/own", data: { title: "Own" } })
      await updateEntry(mixedWriter(2), "docs", "intro", { version: 0, data: { title: "Start here" } })
      expect(await failure(updateEntry(mixedWriter(2), "docs", "setup", { version: 0, data: {} }))).toEqual({
        status: 403,
        message: full,
      })
      expect(await failure(trashEntry(mixedWriter(2), "docs", "setup", { version: 0 }))).toEqual({
        status: 403,
        message: full,
      })
      expect(await failure(createEntry(mixedWriter(2), "docs", { id: "more", data: {} }))).toEqual({
        status: 403,
        message: full,
      })
      expect(await updateEntry(mixedWriter(2), "docs", "intro", { version: 1, data: { title: "Again" } })).toEqual({
        version: 2,
        state: { state: "file, edited" },
      })
      expect(await updateEntry(mixedWriter(2), "docs", "own", { version: 1, data: { title: "Mine" } })).toEqual({
        version: 2,
        state: { state: "admin" },
      })
      expect(await docRow("setup")).toBeUndefined()
      expect(await docRow("more")).toBeUndefined()
    })

    test("a create is a draft at version 1 with its revision and audit row; a taken id or path is 409", async () => {
      expect(await createEntry(writer(), "posts", post("a"))).toEqual({ id: "a", version: 1 })
      expect(await row("a")).toMatchObject({ status: "draft", trashed_at: null })
      expect(Number((await row("a"))!.version)).toBe(1)
      const [first] = await revisions("a")
      expect(first).toMatchObject({
        version: 1,
        entry: { id: "a", collection: "posts", status: "draft", data: { title: "a" } },
      })
      expect(await audit("a")).toEqual([["create", 1, "ada"]])
      expect(announced).toEqual([{ tenant, collection: "posts", id: "a", version: 1 }])
      expect(await failure(createEntry(writer(), "posts", post("a", "again")))).toEqual({
        status: 409,
        message: "posts/a exists already",
      })
      expect(await failure(createEntry(writer(), "posts", { ...post("b"), path: "/a" }))).toEqual({
        status: 409,
        message: "/a is the path of another entry",
      })
      expect(await revisions("a")).toHaveLength(1)
      expect(await row("b")).toBeUndefined()
    })

    test("two saves with one version: one lands, the other is the 409 with the version now, and one revision is written", async () => {
      await createEntry(writer(), "posts", post("a"))
      const saves = await Promise.all(
        ["first", "second"].map((title) =>
          failure(updateEntry(writer(), "posts", "a", { version: 1, data: { title } })),
        ),
      )
      expect(saves.filter((outcome) => outcome === undefined)).toHaveLength(1)
      expect(saves.filter((outcome) => outcome !== undefined)).toEqual([{ status: 409, message: CHANGED(1, 2) }])
      expect((await revisions("a")).map(({ version }) => version)).toEqual([1, 2])
      expect(await audit("a")).toEqual([
        ["create", 1, "ada"],
        ["update", 2, "ada"],
      ])
      expect(await failure(updateEntry(writer(), "posts", "missing", { version: 1, data: {} }))).toEqual({
        status: 404,
        message: "posts/missing does not exist",
      })
    })

    test("a save that moves the path onto another entry's is 409 and writes nothing", async () => {
      await createEntry(writer(), "posts", post("a"))
      await createEntry(writer(), "posts", post("b"))
      expect(await failure(updateEntry(writer(), "posts", "b", { version: 1, path: "/a" }))).toEqual({
        status: 409,
        message: "/a is the path of another entry",
      })
      expect(await revisions("b")).toHaveLength(1)
      expect(await updateEntry(writer(), "posts", "b", { version: 1, path: "/c" })).toEqual({ version: 2 })
    })

    test("the statuses move as the table says, and a move the status refuses is a 409", async () => {
      await createEntry(writer(), "posts", post("a"))
      expect(await failure(archiveEntry(writer(), "posts", "a", { version: 1 }))).toEqual({
        status: 409,
        message: "posts/a is draft; archive takes a published entry",
      })
      expect(await publishEntry(writer(), "posts", "a", { version: 1 })).toEqual({ version: 2, status: "published" })
      expect(await failure(publishEntry(writer(), "posts", "a", { version: 2 }))).toEqual({
        status: 409,
        message: "posts/a is published; publish takes a draft entry",
      })
      expect(await archiveEntry(writer(), "posts", "a", { version: 2 })).toEqual({ version: 3, status: "archived" })
      expect(await failure(publishEntry(writer(), "posts", "a", { version: 3 }))).toEqual({
        status: 409,
        message: "posts/a is archived; publish takes a draft entry",
      })
      expect(await unpublishEntry(writer(), "posts", "a", { version: 3 })).toEqual({ version: 4, status: "draft" })
      expect(await failure(unpublishEntry(writer(), "posts", "a", { version: 4 }))).toEqual({
        status: 409,
        message: "posts/a is draft; unpublish takes a published, scheduled or archived entry",
      })
      expect(await publishEntry(writer(), "posts", "a", { version: 4, at: new Date(Date.now() + HOUR) })).toEqual({
        version: 5,
        status: "scheduled",
      })
      expect(await failure(publishEntry(writer(), "posts", "a", { version: 5 }))).toEqual({
        status: 409,
        message: "posts/a is scheduled; publish takes a draft entry",
      })
      expect(await publishEntry(writer(), "posts", "a", { version: 5, at: new Date(Date.now() + 2 * HOUR) })).toEqual({
        version: 6,
        status: "scheduled",
      })
      expect(
        await failure(publishEntry(writer(), "posts", "a", { version: 6, at: new Date(Date.now() - HOUR) })),
      ).toEqual({
        status: 409,
        message: "posts/a is scheduled; publish takes a draft entry",
      })
      expect(await unpublishEntry(writer(), "posts", "a", { version: 6 })).toEqual({ version: 7, status: "draft" })
      expect((await audit("a")).map(([action]) => action)).toEqual([
        "create",
        "publish",
        "archive",
        "unpublish",
        "schedule",
        "schedule",
        "unpublish",
      ])
      expect((await revisions("a")).map(({ entry }) => entry.status)).toEqual([
        "draft",
        "published",
        "archived",
        "draft",
        "scheduled",
        "scheduled",
        "draft",
      ])
      expect(announced.map(({ version }) => version)).toEqual([1, 2, 3, 4, 5, 6, 7])
    })

    test("a restore past cms.mixed.maxRows is refused, since it adds a row again", async () => {
      const mixed = { maxRows: 1, files: async (name: string) => (name === "docs" ? [] : undefined) }
      const one = { ...writer(), mixed }
      await createEntry(one, "docs", post("a"))
      await trashEntry(one, "docs", "a", { version: 1 })
      await createEntry(one, "docs", post("b"))
      expect(await failure(restoreEntry(one, "docs", "a", { version: 1 }))).toEqual({
        status: 409,
        message: CHANGED(1, 2),
      })
      expect(await failure(restoreEntry(one, "docs", "a", { version: 2 }))).toEqual({
        status: 403,
        message: "docs holds at most 1 edited entries; drop some edits or move the collection to the database",
      })
      await trashEntry(one, "docs", "b", { version: 1 })
      expect(await restoreEntry(one, "docs", "a", { version: 2 })).toEqual({ version: 3, status: "draft" })
    })

    test("trash hides an entry in every status, restore brings it back as it was, and a delete from the trash keeps its revisions", async () => {
      await createEntry(writer(), "posts", post("a"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      expect(await visible()).toEqual(["a"])
      expect(await trashEntry(writer(), "posts", "a", { version: 2 })).toEqual({ version: 3 })
      expect(await visible()).toEqual([])
      expect(await row("a")).toMatchObject({ status: "published" })
      expect(await failure(updateEntry(writer(), "posts", "a", { version: 3, data: {} }))).toEqual({
        status: 409,
        message: "posts/a is in the trash; restore it first",
      })
      expect(await failure(unpublishEntry(writer(), "posts", "a", { version: 3 }))).toEqual({
        status: 409,
        message: "posts/a is in the trash; restore it first",
      })
      expect(await failure(trashEntry(writer(), "posts", "a", { version: 3 }))).toEqual({
        status: 409,
        message: "posts/a is in the trash already",
      })
      expect(await restoreEntry(writer(), "posts", "a", { version: 3 })).toEqual({ version: 4, status: "published" })
      expect(await visible()).toEqual(["a"])
      expect(await failure(restoreEntry(writer(), "posts", "a", { version: 4 }))).toEqual({
        status: 409,
        message: "posts/a is not in the trash",
      })
      expect(await failure(deleteEntry(writer(), "posts", "a", { version: 4 }))).toEqual({
        status: 409,
        message: "posts/a is not in the trash; trash it first",
      })
      await trashEntry(writer(), "posts", "a", { version: 4 })
      expect(await failure(deleteEntry(writer(), "posts", "a", { version: 4 }))).toEqual({
        status: 409,
        message: CHANGED(4, 5),
      })
      await deleteEntry(writer(), "posts", "a", { version: 5 })
      expect(await row("a")).toBeUndefined()
      expect((await revisions("a")).map(({ version }) => version)).toEqual([1, 2, 3, 4, 5])
      expect(await audit("a")).toContainEqual(["delete", 5, "ada"])
      expect(announced.at(-1)).toEqual({ tenant, collection: "posts", id: "a", version: 5 })
    })

    test("an id deleted from the trash can be created again: its versions go on after the revisions kept of it", async () => {
      await createEntry(writer(), "posts", post("a"))
      await trashEntry(writer(), "posts", "a", { version: 1 })
      await deleteEntry(writer(), "posts", "a", { version: 2 })
      expect(await createEntry(writer(), "posts", post("a", "again"))).toEqual({ id: "a", version: 3 })
      expect(await row("a")).toMatchObject({ status: "draft", trashed_at: null })
      expect(Number((await row("a"))!.version)).toBe(3)
      const kept = await revisions("a")
      expect(kept.map(({ version }) => version)).toEqual([1, 2, 3])
      expect(kept[2]!.entry).toMatchObject({ status: "draft", data: { title: "again" } })
      expect((await audit("a")).at(-1)).toEqual(["create", 3, "ada"])
      expect(announced.at(-1)).toEqual({ tenant, collection: "posts", id: "a", version: 3 })
      expect(await updateEntry(writer(), "posts", "a", { version: 3, data: { title: "on" } })).toEqual({ version: 4 })
      const [stored] = await db.sql<{
        collection: string
      }>`select collection from cms_revisions where tenant_id = ${tenant} and entry_id = 'a' and version = 4`
      expect(stored).toEqual({ collection: "posts" })
    })

    test("a scheduled entry is absent before its time and present after it in a fresh render, without a sweep", async () => {
      const now = new Date()
      await createEntry(writer(now), "posts", post("a"))
      const at = new Date(now.getTime() + HOUR)
      expect(await publishEntry(writer(now), "posts", "a", { version: 1, at })).toEqual({
        version: 2,
        status: "scheduled",
      })
      expect(await visible(now)).toEqual([])
      expect(await visible(new Date(at.getTime() - 1))).toEqual([])
      expect(await visible(at)).toEqual(["a"])
      expect(await row("a")).toMatchObject({ status: "scheduled" })
    })

    test("the sweep publishes what is due, announces what expired without moving it, and leaves announced_version equal to version", async () => {
      const now = new Date()
      await createEntry(writer(now), "posts", post("due"))
      await createEntry(writer(now), "posts", post("later"))
      await createEntry(writer(now), "posts", post("ends"))
      await publishEntry(writer(now), "posts", "due", { version: 1, at: new Date(now.getTime() + HOUR) })
      await publishEntry(writer(now), "posts", "later", { version: 1, at: new Date(now.getTime() + 3 * HOUR) })
      await publishEntry(writer(now), "posts", "ends", { version: 1, until: new Date(now.getTime() + HOUR) })
      const sweepAt = new Date(now.getTime() + 2 * HOUR)
      expect(await visible(sweepAt)).toEqual(["due"])
      const calls: Array<[string, boolean]> = []
      const announce = async (announcement: Announcement, expired: boolean) => {
        if (announcement.tenant === tenant) calls.push([announcement.id, expired])
        await announceEntry(db, announcement, { expired })
      }
      const since = await sweepDue(db, { now: sweepAt, announce })
      expect(since).toEqual({ at: sweepAt })
      expect(calls).toContainEqual(["ends", true])
      expect(await row("due")).toMatchObject({ status: "published" })
      expect(await row("later")).toMatchObject({ status: "scheduled" })
      expect(await row("ends")).toMatchObject({ status: "published" })
      expect(Number((await row("ends"))!.version)).toBe(2)
      for (const id of ["due", "later", "ends"]) {
        const { version, announced_version } = (await row(id))!
        expect(Number(announced_version), id).toBe(Number(version))
      }
      expect((await audit("due")).at(-1)).toEqual(["publish", 3, null])
      expect(await audit("ends")).toEqual([
        ["create", 1, "ada"],
        ["publish", 2, "ada"],
      ])
      expect(await visible(sweepAt)).toEqual(["due"])
      calls.length = 0
      await sweepDue(db, { now: new Date(sweepAt.getTime() + 60_000), since, announce })
      expect(calls).toEqual([])
    })

    test("when a scheduled publish or unpublish time passes, cms:due drops the cached answers that read the collection or the entry", async () => {
      const start = new Date()
      let clock = start
      const cached = (where: Record<string, unknown>) =>
        cachedHandler(
          async (event: HamurEvent) => {
            setDbStore(
              createEntryStore({
                database: () => db,
                request: async () => ({ tenant, drafts: false, now: clock, event }),
              }),
            )
            const found = (await queryStore(store, "posts", { ...where, order: [["id", "ASC"]] }, event)) as Array<{
              id: string
            }>
            return found.map(({ id }) => id).join(",")
          },
          { maxAge: 86_400, base: "publish-answers" },
        )
      const list = cached({})
      const page = cached({ where: [{ join: "AND", field: "path", operator: "=", value: "/ends" }] })
      const answer = async (handler: typeof list, path: string) =>
        (await runHandler(handler, createEvent(new Request(`http://${tenant}.test${path}`)))).text()
      await createEntry(writer(start), "posts", post("soon"))
      await createEntry(writer(start), "posts", post("ends"))
      await publishEntry(writer(start), "posts", "soon", { version: 1, at: new Date(start.getTime() + HOUR) })
      await publishEntry(writer(start), "posts", "ends", { version: 1, until: new Date(start.getTime() + HOUR) })
      await sweepDue(db, { now: start })
      expect(await answer(list, "/posts")).toBe("ends")
      expect(await answer(page, "/ends")).toBe("ends")
      clock = new Date(start.getTime() + 2 * HOUR)
      expect(await answer(list, "/posts")).toBe("ends")
      expect(await answer(page, "/ends")).toBe("ends")
      await sweepDue(db, { now: clock })
      expect(await answer(list, "/posts")).toBe("soon")
      expect(await answer(page, "/ends")).toBe("")
    })

    test("an unpublish and a sweep at once: one wins, the other changes nothing", async () => {
      const now = new Date()
      await createEntry(writer(now), "posts", post("a"))
      await publishEntry(writer(now), "posts", "a", { version: 1, at: new Date(now.getTime() + HOUR) })
      const later = new Date(now.getTime() + 2 * HOUR)
      const [unpublished] = await Promise.all([
        failure(unpublishEntry(writer(later), "posts", "a", { version: 2 })),
        sweepDue(db, { now: later, announce: async () => {} }),
      ])
      const { status, version } = (await row("a"))!
      expect(Number(version)).toBe(3)
      if (unpublished === undefined) expect(status).toBe("draft")
      else {
        expect(unpublished).toEqual({ status: 409, message: CHANGED(2, 3) })
        expect(status).toBe("published")
      }
      expect((await revisions("a")).map(({ version }) => version)).toEqual([1, 2, 3])
      expect((await audit("a")).map(([action]) => action)).toEqual([
        "create",
        "schedule",
        unpublished === undefined ? "unpublish" : "publish",
      ])
    })

    test("the dates of an entry move in a write of their own, which a sweep follows: each event once", async () => {
      const now = new Date()
      const on = (hours: number) => new Date(now.getTime() + hours * HOUR)
      const announcing = (at = now) => writer(at, (announcement) => announceEntry(db, announcement))
      let since: Awaited<ReturnType<typeof sweepDue>> = { at: now }
      const sweep = async (hours: number) =>
        void (since = await sweepDue(db, { now: on(hours), ...(since ? { since } : {}) }))
      const own = () =>
        emitted.filter(([, payload]) => payload.tenant === tenant).map(([name, { version }]) => [name, version])
      await createEntry(announcing(), "posts", post("a"))
      await publishEntry(announcing(), "posts", "a", { version: 1, at: on(1), until: on(5) })
      expect(await rescheduleEntry(announcing(), "posts", "a", { version: 2, at: on(3) })).toEqual({
        version: 3,
        status: "scheduled",
      })
      await sweep(2)
      expect([await visible(on(2)), await row("a")]).toMatchObject([[], { status: "scheduled" }])
      expect(own()).toEqual([])
      await sweep(3)
      expect([await visible(on(3)), await row("a")]).toMatchObject([["a"], { status: "published" }])
      expect(await rescheduleEntry(announcing(on(4)), "posts", "a", { version: 4, until: on(8) })).toEqual({
        version: 5,
        status: "published",
      })
      await sweep(6)
      expect(await visible(on(6))).toEqual(["a"])
      await sweep(9)
      await sweep(10)
      expect(await visible(on(9))).toEqual([])
      expect(await rescheduleEntry(announcing(on(10)), "posts", "a", { version: 5, until: null })).toEqual({
        version: 6,
        status: "published",
      })
      await sweep(11)
      expect(await visible(on(100))).toEqual(["a"])
      expect(own()).toEqual([
        ["cms.published", 4],
        ["cms.published", 5],
        ["cms.unpublished", 5],
        ["cms.published", 6],
      ])
      expect((await audit("a")).map(([action]) => action)).toEqual([
        "create",
        "schedule",
        "reschedule",
        "publish",
        "reschedule",
        "reschedule",
      ])
    })

    test("a move of the dates is refused for a draft, the trash, a version that is not the last and dates out of order", async () => {
      const now = new Date()
      const on = (hours: number) => new Date(now.getTime() + hours * HOUR)
      const move = (dates: { version: number; at?: Date; until?: Date | null }) =>
        failure(rescheduleEntry(writer(now), "posts", "a", dates))
      await createEntry(writer(now), "posts", post("a"))
      expect(await move({ version: 1, until: on(1) })).toEqual({
        status: 409,
        message: "posts/a is draft; a move of its dates takes a scheduled or published entry",
      })
      await publishEntry(writer(now), "posts", "a", { version: 1, at: on(2), until: on(4) })
      expect(await move({ version: 1, at: on(3) })).toEqual({ status: 409, message: CHANGED(1, 2) })
      expect(await move({ version: 2, at: on(4) })).toEqual({
        status: 400,
        message: `until must be later than at, ${on(4).toISOString()} (got ${on(4).toISOString()})`,
      })
      expect(await move({ version: 2, until: on(1) })).toEqual({
        status: 400,
        message: `until must be later than at, ${on(2).toISOString()} (got ${on(1).toISOString()})`,
      })
      expect(await move({ version: 2, at: on(-1) })).toEqual({
        status: 400,
        message: `at must be later than now (got ${on(-1).toISOString()})`,
      })
      await unpublishEntry(writer(now), "posts", "a", { version: 2 })
      await publishEntry(writer(now), "posts", "a", { version: 3 })
      expect(await move({ version: 4, at: on(1) })).toEqual({
        status: 409,
        message: `posts/a is public since ${now.toISOString()}; only its end moves`,
      })
      expect(await move({ version: 4, until: on(-1) })).toEqual({
        status: 400,
        message: `until must be later than now (got ${on(-1).toISOString()})`,
      })
      await trashEntry(writer(now), "posts", "a", { version: 4 })
      expect(await move({ version: 5, until: on(1) })).toMatchObject({ status: 409 })
      expect((await revisions("a")).map(({ version }) => version)).toEqual([1, 2, 3, 4, 5])
    })

    test("a move of the publish time and a sweep at once: one wins, and the entry is told as published once", async () => {
      const now = new Date()
      const on = (hours: number) => new Date(now.getTime() + hours * HOUR)
      const announce = (announcement: Announcement) => announceEntry(db, announcement)
      await createEntry(writer(now, announce), "posts", post("a"))
      await publishEntry(writer(now, announce), "posts", "a", { version: 1, at: on(1) })
      const [moved] = await Promise.all([
        failure(
          rescheduleEntry(writer(new Date(on(1).getTime() - 1), announce), "posts", "a", { version: 2, at: on(5) }),
        ),
        sweepDue(db, { now: on(1) }),
      ])
      const { status, version } = (await row("a"))!
      expect(Number(version)).toBe(3)
      if (moved === undefined) expect(status).toBe("scheduled")
      else {
        expect(moved).toEqual({ status: 409, message: CHANGED(2, 3) })
        expect(status).toBe("published")
      }
      await sweepDue(db, { now: on(6) })
      const own = emitted.filter(([, payload]) => payload.tenant === tenant)
      expect(own.map(([name]) => name)).toEqual(["cms.published"])
    })

    test("an end moved once the publish time has come is one write with the publish the sweep owes, told once to the webhooks and the listeners", async () => {
      const now = new Date()
      const on = (hours: number) => new Date(now.getTime() + hours * HOUR)
      const sent: EntryWebhook[] = []
      const webhooks = async (event: EntryWebhook) => void sent.push(event)
      const announce = (announcement: Announcement) => announceEntry(db, announcement, { webhooks })
      await createEntry(writer(now, announce), "posts", post("a"))
      await publishEntry(writer(now, announce), "posts", "a", { version: 1, at: on(1) })
      expect(await rescheduleEntry(writer(on(2), announce), "posts", "a", { version: 2, until: on(4) })).toEqual({
        version: 3,
        status: "published",
      })
      await sweepDue(db, { now: on(3), webhooks })
      expect(await audit("a")).toEqual([
        ["create", 1, "ada"],
        ["schedule", 2, "ada"],
        ["publish", 3, null],
        ["reschedule", 3, "ada"],
      ])
      const { items } = await listRevisions(db, { tenant, collection: "posts", id: "a" })
      expect(items.map(({ version, action }) => [version, action])).toEqual([
        [3, "reschedule"],
        [2, "schedule"],
        [1, "create"],
      ])
      expect(sent.map(({ type, version }) => [type, version])).toEqual([["cms.published", 3]])
      const own = emitted.filter(([, payload]) => payload.tenant === tenant)
      expect(own.map(([name, payload]) => [name, payload.version])).toEqual([["cms.published", 3]])
    })

    test("what a new end does beside is judged by the write, at its own time", async () => {
      const now = new Date()
      const on = (hours: number) => new Date(now.getTime() + hours * HOUR)
      await createEntry(writer(now), "posts", post("a"))
      await publishEntry(writer(now), "posts", "a", { version: 1, until: on(2) })
      const move = (at: Date, until: Date | null, right: "publish" | "unpublish") => {
        const may = { publish: right === "publish", unpublish: right === "unpublish" }
        return rescheduleEntry(writer(at), "posts", "a", { version: 2, until, may })
      }
      const refused = { status: 403, message: "Forbidden" }
      expect(await failure(move(on(1), on(5), "publish"))).toEqual(refused)
      expect(await failure(move(on(2), on(5), "unpublish"))).toEqual(refused)
      expect(await failure(move(on(2), null, "unpublish"))).toEqual(refused)
      expect(Number((await row("a"))!.version)).toBe(2)
      expect((await audit("a")).map(([action]) => action)).toEqual(["create", "publish"])
      expect((await move(on(2), on(5), "publish")).version).toBe(3)
    })

    test("a review is asked, sent back and asked again of a draft alone, and ends with its publish", async () => {
      await createEntry(writer(), "posts", post("a"))
      const ask = (version: number) => reviewEntry(writer(), "posts", "a", { version, review: "requested" })
      const sendBack = (version: number) =>
        reviewEntry(writer(), "posts", "a", { version, review: "changes", note: "Shorter" })
      expect(await failure(sendBack(1))).toEqual({ status: 409, message: "posts/a does not wait for a review" })
      expect(await ask(1)).toEqual({ version: 2, review: "requested" })
      expect(await failure(ask(2))).toEqual({ status: 409, message: "posts/a waits for a review already" })
      expect(await failure(sendBack(1))).toEqual({ status: 409, message: CHANGED(1, 2) })
      expect(await sendBack(2)).toEqual({ version: 3, review: "changes" })
      expect(await ask(3)).toEqual({ version: 4, review: "requested" })
      await publishEntry(writer(), "posts", "a", { version: 4, approves: true })
      expect(await failure(ask(5))).toEqual({
        status: 409,
        message: "posts/a is published; a review takes a draft entry",
      })
      const { review } = (await db.first<{
        review: string | null
      }>`select review from cms_entries where tenant_id = ${tenant} and id = 'a'`)!
      expect(review).toBeNull()
      const details = await db.sql<{
        detail: unknown
      }>`select detail from cms_audit where tenant_id = ${tenant} and entry_id = 'a' order by version`
      expect(details.map(({ detail }) => (typeof detail === "string" ? JSON.parse(detail) : detail))).toEqual([
        null,
        null,
        { note: "Shorter" },
        null,
        { review: "approved" },
      ])
    })

    test("a queue run that throws after the commit is announced by the next sweep, and the announce drops the cached answers", async () => {
      const list = cachedHandler(
        async (event: HamurEvent) => {
          setDbStore(
            createEntryStore({
              database: () => db,
              request: async () => ({ tenant, drafts: false, now: new Date(), event }),
            }),
          )
          return ((await queryStore(store, "posts", {}, event)) as Array<{ title: string }>)
            .map(({ title }) => title)
            .join(",")
        },
        { maxAge: 600, base: "publish-answers" },
      )
      const answer = async () =>
        (await runHandler(list, createEvent(new Request(`http://${tenant}.test/posts`)))).text()
      await createEntry(writer(), "posts", post("a", "one"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      expect(await answer()).toBe("one")
      let runs = 0
      const queue = async (announcement: Announcement) => {
        if (++runs === 1) throw new Error("the queue run failed")
        await announceEntry(db, announcement)
      }
      const logged: string[] = []
      const log = { error: (...args: unknown[]) => void logged.push(String(args.at(-1))) }
      expect(
        await updateEntry(writer(new Date(), queue), "posts", "a", { version: 2, data: { title: "two" } }),
      ).toEqual({
        version: 3,
      })
      expect(runs).toBe(1)
      const { version, announced_version } = (await row("a"))!
      expect([Number(version), Number(announced_version)]).toEqual([3, 0])
      expect(await answer()).toBe("one")
      await sweepDue(db, { log })
      expect(logged).toEqual([])
      expect(Number((await row("a"))!.announced_version)).toBe(3)
      expect(await answer()).toBe("two")
      await announceEntry(db, { tenant, collection: "posts", id: "a", version: 3 })
      expect(Number((await row("a"))!.announced_version)).toBe(3)
    })

    test("cms:announce emits cms.published for a publish, cms.unpublished for an unpublish and a trash, and nothing for a draft", async () => {
      const announcing = writer(new Date(), (announcement) => announceEntry(db, announcement))
      await createEntry(announcing, "posts", post("a"))
      await publishEntry(announcing, "posts", "a", { version: 1 })
      await unpublishEntry(announcing, "posts", "a", { version: 2 })
      await publishEntry(announcing, "posts", "a", { version: 3 })
      await trashEntry(announcing, "posts", "a", { version: 4 })
      const entry = { tenant, collection: "posts", id: "a", path: "/a", previousPaths: [] }
      expect(emitted).toEqual([
        ["cms.published", { ...entry, version: 2 }],
        ["cms.unpublished", { ...entry, version: 3 }],
        ["cms.published", { ...entry, version: 4 }],
        ["cms.unpublished", { ...entry, version: 5 }],
      ])
    })

    test("a scheduled publish emits cms.published when cms:due moves it, and nothing when it is scheduled", async () => {
      const now = new Date()
      const announcing = writer(now, (announcement) => announceEntry(db, announcement))
      await createEntry(announcing, "posts", post("soon"))
      await publishEntry(announcing, "posts", "soon", { version: 1, at: new Date(now.getTime() + HOUR) })
      expect(emitted).toEqual([])
      await sweepDue(db, { now: new Date(now.getTime() + 2 * HOUR) })
      expect(emitted.filter(([, payload]) => payload.tenant === tenant)).toEqual([
        ["cms.published", { tenant, collection: "posts", id: "soon", version: 3, path: "/soon", previousPaths: [] }],
      ])
    })

    test("a listener that throws holds back no mark: its event is kept and cms:due emits it again", async () => {
      await createEntry(writer(), "posts", post("a"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      const announcement = { tenant, collection: "posts", id: "a", version: 2 }
      listen = refuse
      await announceEntry(db, announcement, { log: { error: () => {} } })
      expect(Number((await row("a"))!.announced_version)).toBe(2)
      listen = () => {}
      await announceEntry(db, announcement)
      expect(emitted).toEqual([])
      await due(1)
      expect(emitted).toEqual([["cms.published", { ...announcement, path: "/a", previousPaths: [] }]])
      expect(await owed()).toEqual([])
    })

    test("cms.unpublished is emitted only for an entry visitors read before the write", async () => {
      const now = new Date()
      const announcing = writer(now, (announcement) => announceEntry(db, announcement))
      await createEntry(announcing, "posts", post("draft"))
      await trashEntry(announcing, "posts", "draft", { version: 1 })
      await createEntry(announcing, "posts", post("soon"))
      await publishEntry(announcing, "posts", "soon", { version: 1, at: new Date(now.getTime() + HOUR) })
      await unpublishEntry(announcing, "posts", "soon", { version: 2 })
      expect(emitted).toEqual([])
      await createEntry(announcing, "posts", post("a"))
      await publishEntry(announcing, "posts", "a", { version: 1 })
      await unpublishEntry(announcing, "posts", "a", { version: 2 })
      await trashEntry(announcing, "posts", "a", { version: 3 })
      const entry = { tenant, collection: "posts", id: "a", path: "/a", previousPaths: [] }
      expect(emitted).toEqual([
        ["cms.published", { ...entry, version: 2 }],
        ["cms.unpublished", { ...entry, version: 3 }],
      ])
    })

    test("a late announce of an older version emits what that version's write did, not the row's state now", async () => {
      await createEntry(writer(), "posts", post("a"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      await unpublishEntry(writer(), "posts", "a", { version: 2 })
      await publishEntry(writer(), "posts", "a", { version: 3 })
      await trashEntry(writer(), "posts", "a", { version: 4 })
      for (const version of [2, 3, 4, 5]) await announceEntry(db, { tenant, collection: "posts", id: "a", version })
      const entry = { tenant, collection: "posts", id: "a", path: "/a", previousPaths: [] }
      expect(emitted).toEqual([
        ["cms.published", { ...entry, version: 2 }],
        ["cms.unpublished", { ...entry, version: 3 }],
        ["cms.published", { ...entry, version: 4 }],
        ["cms.unpublished", { ...entry, version: 5 }],
      ])
    })

    test("a hide emits cms.unpublished: the file entry it hides stops being public; a second hide emits nothing", async () => {
      const announcing = announcingFiles()
      await trashEntry(announcing, "docs", "intro", { version: 0 })
      await trashEntry(announcing, "docs", "intro", { version: 1 })
      await updateEntry(announcing, "docs", "setup", { version: 0, data: { title: "Install it" } })
      await trashEntry(announcing, "docs", "setup", { version: 1 })
      const file = { tenant, collection: "docs", previousPaths: [] }
      expect(emitted).toEqual([
        ["cms.unpublished", { ...file, id: "intro", version: 1, path: "/intro" }],
        ["cms.unpublished", { ...file, id: "setup", version: 2, path: "/setup" }],
      ])
    })

    test("the unpublish of a published edit of a file entry emits cms.published: visitors read the file entry again", async () => {
      const announcing = announcingFiles()
      await updateEntry(announcing, "docs", "setup", { version: 0, data: { title: "Install it" } })
      await publishEntry(announcing, "docs", "setup", { version: 1 })
      await unpublishEntry(announcing, "docs", "setup", { version: 2 })
      expect((await docs()).find(({ id }) => id === "setup")).toMatchObject({ title: "Setup" })
      const entry = { tenant, collection: "docs", id: "setup", path: "/setup", previousPaths: [] }
      expect(emitted).toEqual([
        ["cms.published", { ...entry, version: 2 }],
        ["cms.published", { ...entry, version: 3 }],
      ])
    })

    test("the unpublish of an edit that moved a file entry names the file's path, which visitors read again", async () => {
      const announcing = announcingFiles()
      await updateEntry(announcing, "docs", "setup", { version: 0, path: "/start" })
      await publishEntry(announcing, "docs", "setup", { version: 1 })
      await unpublishEntry(announcing, "docs", "setup", { version: 2 })
      const entry = { tenant, collection: "docs", id: "setup" }
      expect(emitted).toEqual([
        ["cms.published", { ...entry, version: 2, path: "/start", previousPaths: ["/setup"] }],
        ["cms.published", { ...entry, version: 3, path: "/setup", previousPaths: ["/start"] }],
      ])
    })

    /** Runs `write` for a listener and a webhook, which get one event with the same addresses or none, and gives it. */
    const toldBy = async (sent: EntryWebhook[], write: () => Promise<unknown>) => {
      sent.length = emitted.length = 0
      await write()
      const own = emitted.filter(([, event]) => event.tenant === tenant)
      const posted = sent.filter(({ site }) => site === tenant)
      const heard = own.map(([name, { path, previousPaths }]) => [name, path, previousPaths])
      expect(posted.map(({ type, path, previousPaths }) => [type, path, previousPaths])).toEqual(heard)
      expect(heard.length).toBeLessThan(2)
      return heard[0]
    }

    test("an event names the address visitors read an entry at and those they no longer do", async () => {
      const sent: EntryWebhook[] = []
      const by = writer(new Date(), (announcement) =>
        announceEntry(db, announcement, { webhooks: async (body) => void sent.push(body) }),
      )
      await createEntry(by, "posts", post("a"))
      const save = (version: number, edit: { path?: string | null; data?: Record<string, unknown> }) => () =>
        updateEntry(by, "posts", "a", { version, ...edit })
      const publish = (version: number) => () => publishEntry(by, "posts", "a", { version })
      expect(await toldBy(sent, publish(1))).toEqual(["cms.published", "/a", []])
      expect(await toldBy(sent, save(2, { data: { title: "Edited" } }))).toEqual(["cms.published", "/a", []])
      expect(await toldBy(sent, save(3, { path: "/b" }))).toEqual(["cms.published", "/b", ["/a"]])
      expect(await toldBy(sent, save(4, { path: null }))).toEqual(["cms.published", null, ["/b"]])
      expect(await toldBy(sent, save(5, { path: "/c" }))).toEqual(["cms.published", "/c", []])
      expect(await toldBy(sent, () => unpublishEntry(by, "posts", "a", { version: 6 }))).toEqual([
        "cms.unpublished",
        "/c",
        [],
      ])
      expect(await toldBy(sent, save(7, { path: "/d" }))).toBeUndefined()
      expect(await toldBy(sent, publish(8))).toEqual(["cms.published", "/d", []])
      expect(await toldBy(sent, () => trashEntry(by, "posts", "a", { version: 9 }))).toEqual([
        "cms.unpublished",
        "/d",
        [],
      ])
    })

    test("an edit that moves a file entry takes it from the file's address, and what ends the edit gives it back", async () => {
      const sent: EntryWebhook[] = []
      const tell = async (body: EntryWebhook) => void sent.push(body)
      const now = new Date(Math.floor(Date.now() / 1000) * 1000)
      const by = { ...announcingFiles(tell), now }
      const there = ["cms.published", "/start", ["/setup"]]
      const back = ["cms.published", "/setup", ["/start"]]
      const move = () => updateEntry(by, "docs", "setup", { version: 0, path: "/start" })
      expect(await toldBy(sent, move)).toBeUndefined()
      expect(await toldBy(sent, () => publishEntry(by, "docs", "setup", { version: 1 }))).toEqual(there)
      const save = () => updateEntry(by, "docs", "setup", { version: 2, data: { title: "Start" } })
      expect(await toldBy(sent, save)).toEqual(["cms.published", "/start", []])
      expect(await toldBy(sent, () => unpublishEntry(by, "docs", "setup", { version: 3 }))).toEqual(back)

      const from = new Date(now.getTime() + HOUR)
      const until = new Date(now.getTime() + 3 * HOUR)
      const schedule = () => publishEntry(by, "docs", "setup", { version: 4, at: from, until })
      expect(await toldBy(sent, schedule)).toBeUndefined()
      const moved = new Date(now.getTime() + 2 * HOUR)
      expect(await toldBy(sent, () => sweepDue(db, { now: moved, files, webhooks: tell }))).toEqual(there)
      const key = { tenant, collection: "docs", id: "setup", version: 6 }
      const end = () => announceEntry(db, key, { expired: true, files, webhooks: tell })
      expect(await toldBy(sent, end)).toEqual(back)
      const [first] = sent
      expect(first!.at).toBe(until.toISOString())
      await db.run`update cms_revisions set end_announced = 0 where tenant_id = ${tenant}`
      await toldBy(sent, end)
      expect(JSON.stringify(sent[0])).toBe(JSON.stringify(first))
    })

    test("a dropped edit gives the file entry back to visitors, at the file's address, and is written in the history", async () => {
      const sent: EntryWebhook[] = []
      const by = announcingFiles(async (body) => void sent.push(body))
      await updateEntry(by, "docs", "setup", { version: 0, path: "/start", data: { title: "Start" } })
      await publishEntry(by, "docs", "setup", { version: 1 })
      expect(await failure(dropEdit(by, "docs", "setup", { version: 1 }))).toEqual({
        status: 409,
        message: CHANGED(1, 2),
      })
      expect(await docRow("setup")).toMatchObject({ version: 2 })
      expect(await toldBy(sent, () => dropEdit(by, "docs", "setup", { version: 2 }))).toEqual([
        "cms.published",
        "/setup",
        ["/start"],
      ])
      expect(await docRow("setup")).toBeUndefined()
      expect((await docs()).map(({ title }) => title)).toEqual(["Intro", "Setup"])
      expect((await audit("setup")).at(-1)).toEqual(["delete", 3, "ada"])
      expect((await revisions("setup")).map(({ version }) => version)).toEqual([1, 2, 3])
      expect(await failure(dropEdit(by, "docs", "setup", { version: 3 }))).toEqual({
        status: 409,
        message: "docs/setup has no edit to drop",
      })
      await updateEntry(by, "docs", "intro", { version: 0, data: { title: "Edited" } })
      await trashEntry(by, "docs", "intro", { version: 1 })
      expect(await failure(dropEdit(by, "docs", "intro", { version: 2 }))).toEqual({
        status: 404,
        message: "docs/intro does not exist",
      })
    })

    test("a save that restores a revision keeps a block whose component is gone, which any other save refuses", async () => {
      const body = ["root", {}, ["callout", {}, "Note"]]
      const blocks = { list: [{ name: "callout", schema: {}, props: [] }], schemas: {} }
      await createEntry({ ...writer(), blocks }, "posts", { ...post("a"), body })
      await updateEntry(writer(), "posts", "a", { version: 1, body: ["root", {}] })
      const edit = { version: 2, data: { title: "a" }, body }
      expect(await failure(updateEntry(writer(), "posts", "a", edit))).toMatchObject({ status: 422 })
      expect(await updateEntry(writer(), "posts", "a", { ...edit, revision: 1 })).toEqual({ version: 3 })
      const row = await db.first<{
        detail: unknown
      }>`select detail from cms_audit where tenant_id = ${tenant} and version = 3`
      expect(typeof row!.detail === "string" ? JSON.parse(row!.detail) : row!.detail).toEqual({ revision: 1 })
    })

    test("the trash of a file entry that an edit moved names the address visitors read it at", async () => {
      const announcing = announcingFiles()
      await updateEntry(announcing, "docs", "setup", { version: 0, path: "/start" })
      await publishEntry(announcing, "docs", "setup", { version: 1 })
      emitted.length = 0
      await trashEntry(announcing, "docs", "setup", { version: 2 })
      const entry = { tenant, collection: "docs", id: "setup", version: 3 }
      expect(emitted).toEqual([["cms.unpublished", { ...entry, path: "/start", previousPaths: [] }]])
    })

    test("two moves in one announce are two webhooks with an address each and one event with both", async () => {
      await createEntry(writer(), "posts", post("a"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      await announceEntry(db, { tenant, collection: "posts", id: "a", version: 2 })
      emitted.length = 0
      await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
      await updateEntry(writer(), "posts", "a", { version: 3, path: "/c" })
      const sent: EntryWebhook[] = []
      const webhooks = async (body: EntryWebhook) => void sent.push(body)
      await announceEntry(db, { tenant, collection: "posts", id: "a", version: 4 }, { webhooks })
      expect(sent.map(({ path, previousPaths }) => [path, previousPaths])).toEqual([
        ["/b", ["/a"]],
        ["/c", ["/b"]],
      ])
      expect(emitted.map(([, { path, previousPaths }]) => [path, previousPaths])).toEqual([["/c", ["/a", "/b"]]])
    })

    test("an event that takes the place of one a listener refused lists its addresses too", async () => {
      await createEntry(writer(), "posts", post("a"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      const announce = (version: number) =>
        announceEntry(db, { tenant, collection: "posts", id: "a", version }, { log: { error: () => {} } })
      await announce(2)
      emitted.length = 0
      listen = refuse
      await updateEntry(writer(), "posts", "a", { version: 2, path: "/b" })
      await announce(3)
      listen = () => {}
      await updateEntry(writer(), "posts", "a", { version: 3, path: "/c" })
      await announce(4)
      await due(1)
      expect(emitted.map(([, { path, previousPaths }]) => [path, previousPaths])).toEqual([["/c", ["/a", "/b"]]])
    })

    test("an event kept before events had previousPaths is emitted with none", async () => {
      const key = { tenant, collection: "posts", id: "a" }
      const event = {
        type: "cms.published",
        site: tenant,
        collection: "posts",
        id: "a",
        version: 2,
        path: "/a",
        at: "",
      }
      await keepRetry(db, await listenersId(key), "listeners", keptBody(event as EntryWebhook))
      await due(1)
      expect(emitted).toEqual([["cms.published", { ...key, version: 2, path: "/a", previousPaths: [] }]])
    })

    test("the trash and the delete of a row whose file is gone are told as those of any other entry", async () => {
      const told: string[] = []
      const announcing = announcingFiles(async ({ type }) => void told.push(type))
      await updateEntry(announcing, "docs", "setup", { version: 0, data: { title: "Install it" } })
      await publishEntry(announcing, "docs", "setup", { version: 1 })
      expect(told.splice(0)).toEqual(["cms.published"])
      const { mixed: _, ...asRow } = announcing
      await trashEntry(asRow, "docs", "setup", { version: 2 })
      expect(told.splice(0)).toEqual(["cms.published"])
      await restoreEntry(announcing, "docs", "setup", { version: 3 })
      told.length = 0
      docFiles = docFiles.filter(({ id }) => id !== "setup")
      await trashEntry(announcing, "docs", "setup", { version: 4 })
      expect((await docs()).map(({ id }) => id)).toEqual(["intro"])
      await deleteEntry(announcing, "docs", "setup", { version: 5 })
      expect(told).toEqual(["cms.unpublished", "cms.deleted"])
    })

    test("a trash whose announce was lost emits cms.unpublished once the entry is deleted, from its row in cms_deletes", async () => {
      const announcing = writer(new Date(), (announcement) => announceEntry(db, announcement))
      await createEntry(announcing, "posts", post("a"))
      await publishEntry(announcing, "posts", "a", { version: 1 })
      await trashEntry(writer(), "posts", "a", { version: 2 })
      await deleteEntry(writer(), "posts", "a", { version: 3 })
      const trashed = { tenant, collection: "posts", id: "a", version: 3 }
      await announceEntry(db, trashed)
      await announceEntry(db, trashed)
      const entry = { tenant, collection: "posts", id: "a", path: "/a", previousPaths: [] }
      expect(emitted).toEqual([
        ["cms.published", { ...entry, version: 2 }],
        ["cms.unpublished", { ...entry, version: 3 }],
      ])
      expect(await db.sql`select version from cms_deletes where tenant_id = ${tenant}`).toEqual([])
    })

    test("a later event takes the place of one a listener refused, which is never emitted", async () => {
      await createEntry(writer(), "posts", post("a"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      listen = refuse
      const silent = { log: { error: () => {} } }
      await announceEntry(db, { tenant, collection: "posts", id: "a", version: 2 }, silent)
      listen = () => {}
      await unpublishEntry(writer(), "posts", "a", { version: 2 })
      await announceEntry(db, { tenant, collection: "posts", id: "a", version: 3 })
      expect([emitted, Number((await row("a"))!.announced_version)]).toEqual([[], 3])
      expect(await owed()).toEqual([[tenant, "listeners", 0]])
      await due(0.5)
      expect(emitted).toEqual([])
      await due(1)
      const entry = { tenant, collection: "posts", id: "a", path: "/a", previousPaths: [] }
      expect(emitted).toEqual([["cms.unpublished", { ...entry, version: 3 }]])
      expect(await owed()).toEqual([])
    })

    test("an announce that covers a publish and an unpublish emits the unpublish alone", async () => {
      await createEntry(writer(), "posts", post("a"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      await unpublishEntry(writer(), "posts", "a", { version: 2 })
      await announceEntry(db, { tenant, collection: "posts", id: "a", version: 3 })
      expect(emitted.map(([name, { version }]) => [name, version])).toEqual([["cms.unpublished", 3]])
      expect(await owed()).toEqual([])
    })

    test("an event kept while a slow or failing listener has the one before is emitted once that is done, also when a sweep runs meanwhile", async () => {
      await createEntry(writer(), "posts", post("a"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      await unpublishEntry(writer(), "posts", "a", { version: 2 })
      for (const fails of [false, true]) {
        if (fails) {
          await publishEntry(writer(), "posts", "a", { version: 3 })
          await unpublishEntry(writer(), "posts", "a", { version: 4 })
        }
        const version = fails ? 4 : 2
        emitted.length = 0
        let calls = 0
        listen = async () => {
          if (calls++) return
          await announceEntry(db, { tenant, collection: "posts", id: "a", version: version + 1 })
          await due(0.5)
          expect([calls, emitted]).toEqual([1, []])
          if (fails) refuse()
        }
        const lines: unknown[] = []
        const log = { error: (...args: unknown[]) => void lines.push(args.at(-1)) }
        await announceEntry(db, { tenant, collection: "posts", id: "a", version }, { log })
        expect(emitted.map(([name, event]) => [name, event.version])).toEqual([
          ...(fails ? [] : [["cms.published", version]]),
          ["cms.unpublished", version + 1],
        ])
        expect([calls, lines, await owed()]).toEqual([2, [], []])
      }
    })

    test("a sweep whose lease ends stops before its next step, and the next sweep does the rest", async () => {
      const now = new Date()
      for (const id of ["a", "b"]) {
        await createEntry(writer(now), "posts", post(id))
        await publishEntry(writer(now), "posts", id, { version: 1, at: new Date(now.getTime() + HOUR) })
      }
      const sweepAt = new Date(now.getTime() + 2 * HOUR)
      let steps = 0
      expect(await sweepDue(db, { now: sweepAt, holds: () => steps++ < 2 })).toBeUndefined()
      const statuses = async () => [(await row("a"))!.status, (await row("b"))!.status].sort()
      expect(await statuses()).toEqual(["published", "scheduled"])
      await sweepDue(db, { now: sweepAt })
      expect(await statuses()).toEqual(["published", "published"])
    })

    test("a sweep stopped among the expired entries resumes at the first one it did not announce", async () => {
      const now = new Date()
      for (const [id, hours] of [
        ["x", 10],
        ["y", 11],
      ] as const) {
        await createEntry(writer(now), "posts", post(id))
        await publishEntry(writer(now), "posts", id, { version: 1, until: new Date(now.getTime() + hours * HOUR) })
      }
      const sweepAt = new Date(now.getTime() + 12 * HOUR)
      await sweepDue(db, { now: sweepAt, since: { at: sweepAt }, announce: async () => {} })
      const expired: string[] = []
      const announce = async (announcement: Announcement, isExpired: boolean) => {
        if (isExpired && announcement.tenant === tenant) expired.push(announcement.id)
      }
      const first = await sweepDue(db, {
        now: sweepAt,
        since: { at: new Date(now.getTime() + 9 * HOUR) },
        announce,
        holds: () => expired.length < 1,
      })
      expect(expired).toEqual(["x"])
      expect(first).toEqual({
        at: new Date(now.getTime() + 10 * HOUR),
        entry: { tenant, collection: "posts", id: "x" },
      })
      const second = await sweepDue(db, { now: sweepAt, since: first, announce })
      expect(expired).toEqual(["x", "y"])
      expect(second).toEqual({ at: sweepAt })
      await sweepDue(db, { now: new Date(sweepAt.getTime() + 60_000), since: second, announce })
      expect(expired).toEqual(["x", "y"])
    })

    test("cms:due holds the lock: of two runs at once one sweeps, and a run that ends keeps where its next one starts", async () => {
      await useStorage("data").removeItem("cms:due:since")
      expect((await Promise.all([runDue(db), runDue(db)])).sort()).toEqual([false, true])
      const since = await useStorage("data").getItem<{ at: string }>("cms:due:since")
      expect(typeof since?.at).toBe("string")
      expect(await runDue(db)).toBe(true)
    })

    test("an ask for a search index that fails holds back no event and is asked again by each sweep until one succeeds", async () => {
      const failures: string[] = []
      const log = { error: (...args: unknown[]) => void failures.push(String(args.at(-1))) }
      const asks: string[] = []
      let down = true
      const ask = async (site: string, collection: string) => {
        if (site !== tenant) return
        asks.push(collection)
        if (down) throw new Error("the queue is down")
      }
      const sweep = () => runDue(db, log, { ask, sweep: async () => {} })
      const names = () => emitted.map(([name, { id, version }]) => [name, id, version])
      const kept = async () =>
        (
          await db.sql<{
            collection: string
          }>`select collection from cms_search_asks where tenant_id = ${tenant}`
        ).map(({ collection }) => collection)
      const announce = async () => {
        for (const announcement of announced.splice(0)) await announceEntry(db, announcement, { search: ask, log })
      }
      const failed = `cms: the search index of "posts" for site "${tenant}" could not be asked for; the next sweep asks again`
      await createEntry(writer(), "posts", post("a"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      await announce()
      expect(names()).toEqual([["cms.published", "a", 2]])
      expect(Number((await row("a"))!.announced_version)).toBe(2)
      expect(failures).toEqual([failed, failed])
      await trashEntry(writer(), "posts", "a", { version: 2 })
      await deleteEntry(writer(), "posts", "a", { version: 3 })
      await announce()
      const events = [
        ["cms.published", "a", 2],
        ["cms.unpublished", "a", 3],
      ]
      expect(names()).toEqual(events)
      expect(await db.sql`select version from cms_deletes where tenant_id = ${tenant}`).toEqual([])
      expect(await kept()).toEqual(["posts"])
      failures.length = asks.length = 0
      await sweep()
      expect([asks, failures, await kept()]).toEqual([["posts"], [failed], ["posts"]])
      down = false
      await sweep()
      expect([asks, await kept()]).toEqual([["posts", "posts"], []])
      await sweep()
      expect([asks.length, names()]).toEqual([2, events])
    })

    test("an ask that fails while the sweep asks again for the same index stays for the next sweep", async () => {
      const log = { error: () => {} }
      const down = async () => {
        throw new Error("the queue is down")
      }
      await createEntry(writer(), "posts", post("a"))
      await announceEntry(db, announced.shift()!, { search: down, log })
      let asks = 0
      const ask = async (site: string) => {
        if (site !== tenant || ++asks > 1) return
        await updateEntry(writer(), "posts", "a", { version: 1, data: { title: "later" } })
        await announceEntry(db, announced.shift()!, { search: down, log })
      }
      const sweep = () => runDue(db, log, { ask, sweep: async () => {} })
      const kept = async () => (await db.sql`select write_id from cms_search_asks where tenant_id = ${tenant}`).length
      await sweep()
      expect([asks, await kept()]).toEqual([1, 1])
      await sweep()
      expect([asks, await kept()]).toEqual([2, 0])
    })

    test("a failed ask for an expired entry emits its event once and lets the sweep's cursor pass", async () => {
      const now = new Date()
      await createEntry(writer(now), "posts", post("a"))
      await publishEntry(writer(now), "posts", "a", { version: 1, until: new Date(now.getTime() + HOUR) })
      for (const announcement of announced.splice(0)) await announceEntry(db, announcement)
      emitted.length = 0
      const search = async () => {
        throw new Error("the queue is down")
      }
      const log = { error: () => {} }
      const later = new Date(now.getTime() + 2 * HOUR)
      const since = await sweepDue(db, { now: later, since: { at: now }, search, log })
      expect(since).toEqual({ at: later })
      await sweepDue(db, { now: later, ...(since ? { since } : {}), search, log })
      expect(emitted.flatMap(([name, event]) => (event.tenant === tenant ? [[name, event.id]] : []))).toEqual([
        ["cms.unpublished", "a"],
      ])
      await db.run`delete from cms_search_asks`
    })

    test("announces that back up leave the search sweep time of its own", async () => {
      for (const id of ["a", "b", "c", "d", "e", "f"]) await createEntry(writer(), "posts", post(id))
      const log = { error: () => {} }
      let asks = 0
      const left: number[] = []
      try {
        await runDue(db, log, {
          ask: async () => {
            asks++
            setSystemTime(new Date(Date.now() + 12_000))
          },
          sweep: async ({ until }) => void left.push(until - Date.now()),
        })
      } finally {
        setSystemTime()
      }
      expect(asks).toBe(3)
      expect(left[0]).toBeGreaterThan(0)
      await sweepDue(db, { log })
    })

    test("the size counts data and body as the JSON they are written as, an unchanged body of a partial save too", async () => {
      const quoted = (count: number) => md('"'.repeat(count))
      const quotes = quoted(1_000_000)
      expect((await failure(createEntry(writer(), "posts", { ...post("q"), body: quotes })))?.status).toBe(413)
      await createEntry(writer(), "posts", post("a"))
      expect((await failure(updateEntry(writer(), "posts", "a", { version: 1, body: quotes })))?.status).toBe(413)
      expect(await updateEntry(writer(), "posts", "a", { version: 1, body: quoted(900_000) })).toEqual({
        version: 2,
      })
      expect(
        (await failure(updateEntry(writer(), "posts", "a", { version: 2, data: { title: "x".repeat(150_000) } })))
          ?.status,
      ).toBe(413)
    })

    if (dialect !== "sqlite")
      test("a delete that a restore beats writes no delete audit and answers 409", async () => {
        await createEntry(writer(), "posts", post("a"))
        await trashEntry(writer(), "posts", "a", { version: 1 })
        const other = createDatabase("restore", dialect, open)
        let release!: () => void
        let updated!: () => void
        const held = new Promise<void>((resolve) => (updated = resolve))
        const restore = other.transaction(async (tx) => {
          await tx.run`update cms_entries set trashed_at = null, version = version + 1 where tenant_id = ${tenant} and collection = 'posts' and id = 'a'`
          updated()
          await new Promise<void>((resolve) => (release = resolve))
        })
        await held
        const deleted = failure(deleteEntry(writer(), "posts", "a", { version: 2 }))
        await Bun.sleep(300)
        release()
        await restore
        await other.close()
        expect(await deleted).toEqual({ status: 409, message: CHANGED(2, 3) })
        expect((await audit("a")).map(([action]) => action)).toEqual(["create", "trash"])
        expect(await row("a")).toMatchObject({ trashed_at: null })
      })

    test("a delete whose announce failed is announced by the next sweep after its row is gone", async () => {
      const list = cachedHandler(
        async (event: HamurEvent) => {
          setDbStore(
            createEntryStore({
              database: () => db,
              request: async () => ({ tenant, drafts: false, now: new Date(), event }),
            }),
          )
          return ((await queryStore(store, "posts", {}, event)) as Array<{ title: string }>)
            .map(({ title }) => title)
            .join(",")
        },
        { maxAge: 600, base: "publish-answers" },
      )
      const answer = async () =>
        (await runHandler(list, createEvent(new Request(`http://${tenant}.test/posts`)))).text()
      await createEntry(writer(), "posts", post("a", "one"))
      await publishEntry(writer(), "posts", "a", { version: 1 })
      expect(await answer()).toBe("one")
      const down = async () => {
        throw new Error("the queue is down")
      }
      await trashEntry(writer(new Date(), down), "posts", "a", { version: 2 })
      await deleteEntry(writer(new Date(), down), "posts", "a", { version: 3 })
      expect(await answer()).toBe("one")
      const swept: Announcement[] = []
      const announce = async (announcement: Announcement, expired: boolean) => {
        if (announcement.tenant === tenant) swept.push(announcement)
        await announceEntry(db, announcement, { expired })
      }
      await sweepDue(db, { announce })
      expect(swept).toEqual([{ tenant, collection: "posts", id: "a", version: 3 }])
      expect(await answer()).toBe("")
      swept.length = 0
      await sweepDue(db, { announce })
      expect(swept).toEqual([])
    })

    test("an id that is no cache tag as written, with a space or past the length of a tag, is read and announced under one tag", async () => {
      const page = cachedHandler(
        async (event: HamurEvent) => {
          setDbStore(
            createEntryStore({
              database: () => db,
              request: async () => ({ tenant, drafts: false, now: new Date(), event }),
            }),
          )
          const path = new URL(event.request.url).pathname
          const found = (await queryStore(
            store,
            "posts",
            { where: [{ join: "AND", field: "path", operator: "=", value: path }] },
            event,
          )) as Array<{ title: string }>
          return found.map(({ title }) => title).join(",")
        },
        { maxAge: 600, base: "publish-answers" },
      )
      const answer = async (path: string) =>
        (await runHandler(page, createEvent(new Request(`http://${tenant}.test${path}`)))).text()
      const announce: Writer["announce"] = (announcement) => announceEntry(db, announcement)
      for (const [id, path] of [
        ["post one", "/one"],
        ["é".repeat(60), "/long"],
      ] as const) {
        await createEntry(writer(new Date(), announce), "posts", { id, path, data: { title: "first" } })
        await publishEntry(writer(new Date(), announce), "posts", id, { version: 1 })
        expect(await answer(path)).toBe("first")
        await updateEntry(writer(new Date(), announce), "posts", id, { version: 2, data: { title: "second" } })
        expect(await answer(path)).toBe("second")
      }
    })

    test("a sweep past its cutoff starts no query and keeps the cursor it was given", async () => {
      let queries = 0
      const counted = new Proxy(db, {
        get: (target, key) => {
          const value = Reflect.get(target, key)
          return typeof value === "function"
            ? (...args: unknown[]) => {
                queries++
                return value.apply(target, args)
              }
            : value
        },
      })
      const since = { at: new Date() }
      expect(await sweepDue(counted, { since, holds: () => false })).toBe(since)
      expect(queries).toBe(0)
    })

    test("cms:due writes no cursor once its lease has ended", async () => {
      const data = useStorage("data")
      await data.removeItem("lock:cms:due")
      const kept = { at: new Date(0).toISOString() }
      await data.setItem("cms:due:since", kept)
      const late = new Proxy(db, {
        get: (target, key) => {
          const value = Reflect.get(target, key)
          return key === "sql"
            ? (...args: unknown[]) => {
                setSystemTime(new Date(Date.now() + 120_000))
                return value.apply(target, args)
              }
            : value
        },
      })
      try {
        expect(await runDue(late)).toBe(true)
      } finally {
        setSystemTime()
      }
      expect(await data.getItem("cms:due:since")).toEqual(kept)
      await data.removeItem("lock:cms:due")
    })

    test("a sweep stopped within entries of one unpublish time resumes after the last one it announced", async () => {
      const now = new Date()
      const until = new Date(now.getTime() + 100 * HOUR)
      for (const id of ["x", "y"]) {
        await createEntry(writer(now), "posts", post(id))
        await publishEntry(writer(now), "posts", id, { version: 1, until })
      }
      const sweepAt = new Date(until.getTime() + HOUR)
      const expired: string[] = []
      const announce = async (announcement: Announcement, isExpired: boolean) => {
        if (isExpired && announcement.tenant === tenant) expired.push(announcement.id)
      }
      const since = { at: new Date(until.getTime() - HOUR) }
      const first = await sweepDue(db, { now: sweepAt, since, announce, holds: () => expired.length < 1 })
      expect(expired).toEqual(["x"])
      expect(first).toEqual({ at: until, entry: { tenant, collection: "posts", id: "x" } })
      await sweepDue(db, { now: sweepAt, since: first, announce, holds: () => expired.length < 2 })
      expect(expired).toEqual(["x", "y"])
    })

    test("an expired entry whose announce failed is kept, holds back no entry after it and is announced once it succeeds", async () => {
      const now = new Date(Math.floor(Date.now() / 1000) * 1000)
      const before = new Date(now.getTime() - 3 * HOUR)
      for (const [id, hours] of [
        ["x", -2],
        ["y", -1],
      ] as const) {
        await createEntry(writer(before), "posts", post(id))
        await publishEntry(writer(before), "posts", id, { version: 1, until: new Date(now.getTime() + hours * HOUR) })
      }
      const since = { at: new Date(now.getTime() - 3 * HOUR) }
      let down = true
      const expired: string[] = []
      const announce = async (announcement: Announcement, isExpired: boolean) => {
        if (!isExpired || announcement.tenant !== tenant) return
        if (down && announcement.id === "x") throw new Error("the tag storage is down")
        expired.push(announcement.id)
      }
      const lines: string[] = []
      const log = { error: (_: unknown, message = "") => void lines.push(message) }
      expect(await sweepDue(db, { now, since, announce, log })).toEqual({ at: now })
      expect(lines).toEqual([`cms: posts/x of site ${tenant} could not be announced; cms:due tries again in 1 minute`])
      await sweepDue(db, { now, since, announce, log })
      expect([expired, lines.length]).toEqual([["y", "y"], 1])
      down = false
      await sweepDue(db, { now, since: { at: now }, log })
      await useStorage("data").setItem("cms:due:since", { at: now.toISOString() })
      emitted.length = 0
      await due(1, log)
      expect(emitted.map(([name, { id }]) => [name, id])).toEqual([["cms.unpublished", "x"]])
      expect(await owed()).toEqual([])
    })

    test("a failed announce that cannot be kept ends the sweep before it, and nothing after it was announced", async () => {
      await db.run`delete from cms_entries`
      const now = new Date(Math.floor(Date.now() / 1000) * 1000)
      for (const [id, hours] of [
        ["x", -3],
        ["y", -2],
        ["z", -1],
      ] as const) {
        await createEntry(writer(now), "posts", post(id))
        await publishEntry(writer(now), "posts", id, { version: 1, until: new Date(now.getTime() + hours * HOUR) })
      }
      const down = new Proxy(db, {
        get: (target, key) => (key === "run" ? () => Promise.reject(new Error("gone")) : Reflect.get(target, key)),
      })
      const tried: string[] = []
      const announce = async ({ id }: Announcement) => {
        tried.push(id)
        if (id === "y") throw new Error("gone")
      }
      const lines: string[] = []
      const log = { error: (_: unknown, message = "") => void lines.push(message) }
      const since = { at: new Date(now.getTime() - 4 * HOUR) }
      expect(await sweepDue(down, { now, since, announce, log })).toEqual({
        at: new Date(now.getTime() - 3 * HOUR),
        entry: { tenant, collection: "posts", id: "x" },
      })
      expect(tried).toEqual(["x", "y"])
      expect(lines).toEqual([`cms: the sweep stopped at posts/y of site ${tenant}, whose failure could not be kept`])
    })

    describe("what an announce tells outside the app", () => {
      let hooks: string[] = []
      let status = 200
      let hook: ReturnType<typeof Bun.serve>
      const logged: Array<[string, string]> = []
      const log = {
        warn: (message: string) => void logged.push(["", message]),
        error: (error: unknown, message = "") =>
          void logged.push(message ? [String(error), message] : ["", String(error)]),
      }
      const rebuild = createRebuild({
        url: () => "https://hooks.test/build/t0ken?branch=main",
        storage: () => useStorage("data"),
        log: () => log,
        send: (url, init) => fetch(new URL(new URL(url).pathname + new URL(url).search, hook.url), init),
      })
      const sent: EntryWebhook[] = []
      const webhooks = async (body: EntryWebhook) => void sent.push(body)

      beforeAll(() => {
        hook = Bun.serve({
          port: 0,
          async fetch(request) {
            const { pathname, search } = new URL(request.url)
            const type = request.headers.get("content-type")
            hooks.push(`${request.method} ${pathname}${search} ${type} ${JSON.stringify(await request.text())}`)
            return new Response(null, { status, headers: { location: "/elsewhere" } })
          },
        })
      })
      afterAll(() => hook.stop(true))
      afterEach(() => void setSystemTime())
      beforeEach(async () => {
        await useStorage("data").removeItem("lock:cms:due")
        await useStorage("data").removeItem("cms:rebuild")
        await db.run`delete from cms_entries`
        await runDue(db, log)
        hooks = []
        status = 200
        emitted.length = 0
        sent.length = 0
        logged.length = 0
      })

      const POST = 'POST /build/t0ken?branch=main application/json ""'
      const announce = (version: number) =>
        announceEntry(db, { tenant, collection: "posts", id: "a", version }, { webhooks, rebuild, log })

      test("a publish posts the rebuild hook once, with an empty body; a draft and a repeat post nothing", async () => {
        await createEntry(writer(), "posts", post("a"))
        await announce(1)
        expect(hooks).toEqual([])
        await publishEntry(writer(), "posts", "a", { version: 1 })
        await announce(2)
        await announce(2)
        expect(hooks).toEqual([POST])
        await db.run`insert into cms_menu_writes (tenant_id, write_id) values (${tenant}, 'm')`
        await announceMenus(db, { tenant, menus: "other" }, rebuild)
        expect(hooks).toEqual([POST])
        await runDue(db, log, undefined, { rebuild })
        await announceMenus(db, { tenant, menus: "m" }, rebuild)
        expect(hooks).toEqual([POST, POST])
      })

      test("a change of a media file posts the rebuild hook once, by its announce or by the sweep that finds its row, and one that owes no rebuild posts nothing", async () => {
        const change = (id: string, owes: number) =>
          db.run`insert into cms_media_writes (tenant_id, write_id, rebuild) values (${tenant}, ${id}, ${owes})`
        await change("m1", 1)
        await announceMedia(db, { tenant, media: "other" }, rebuild)
        expect(hooks).toEqual([])
        await announceMedia(db, { tenant, media: "m1" }, rebuild)
        await announceMedia(db, { tenant, media: "m1" }, rebuild)
        await runDue(db, log, undefined, { rebuild })
        expect(hooks).toEqual([POST])
        await change("m2", 1)
        await runDue(db, log, undefined, { rebuild })
        await announceMedia(db, { tenant, media: "m2" }, rebuild)
        expect(hooks).toEqual([POST, POST])
        await change("m3", 0)
        await runDue(db, log, undefined, { rebuild })
        expect(hooks).toEqual([POST, POST])
        expect(await db.sql`select write_id from cms_media_writes where tenant_id = ${tenant}`).toEqual([])
      })

      test("a rebuild hook that answers 500 holds back no event and no mark, and a sweep posts it once its wait is over", async () => {
        status = 500
        await createEntry(writer(), "posts", post("a"))
        await publishEntry(writer(), "posts", "a", { version: 1 })
        await announce(2)
        expect(emitted.map(([name]) => name)).toEqual(["cms.published"])
        expect(Number((await row("a"))!.announced_version)).toBe(2)
        const sweep = () => runDue(db, log, undefined, { rebuild })
        await sweep()
        expect(hooks).toEqual([POST])
        expect(logged).toEqual([
          ["Error: hooks.test answered 500", "cms: the rebuild hook failed; cms:due posts it again in 1 minute"],
        ])
        status = 200
        try {
          setSystemTime(new Date(Date.now() + MINUTE))
          await sweep()
          await sweep()
        } finally {
          setSystemTime()
        }
        expect(hooks).toEqual([POST, POST])
      })

      test("the steps of a sweep after the announces each have time of their own: the hook is posted when those fill the sweep", async () => {
        await createEntry(writer(), "posts", post("a"))
        await publishEntry(writer(), "posts", "a", { version: 1 })
        const left: Record<string, number> = {}
        const pass = (ms: number) => void setSystemTime(new Date(Date.now() + ms))
        try {
          await runDue(
            db,
            log,
            { ask: async () => pass(24_000), sweep: async ({ until }) => void (left.search = until - Date.now()) },
            {
              rebuild: {
                ...rebuild,
                post: async () => {
                  await rebuild.post()
                  pass(10_000)
                },
              },
              webhooks: {
                send: webhooks,
                again: async ({ until }) => {
                  left.webhooks = until - Date.now()
                  pass(left.webhooks)
                },
              },
            },
          )
        } finally {
          setSystemTime()
        }
        expect(hooks).toEqual([POST])
        expect(left.webhooks).toBeGreaterThan(0)
        expect(left.search).toBeGreaterThan(0)
      })

      test("the ended uploads come last, until the end of the sweep, and wait for the next one when no time is left", async () => {
        const steps: string[] = []
        let left = 0
        const sweep = (searchFor: number) =>
          runDue(
            db,
            log,
            {
              ask: async () => {},
              sweep: async () => {
                steps.push("search")
                setSystemTime(new Date(Date.now() + searchFor))
              },
            },
            {
              uploads: async ({ until }) => {
                steps.push("uploads")
                left = until - Date.now()
              },
            },
          )
        try {
          await sweep(50_000)
          expect(steps).toEqual(["search"])
          setSystemTime()
          await sweep(1000)
          expect(steps).toEqual(["search", "search", "uploads"])
          expect(left).toBeGreaterThan(0)
          // real clock: the search step moves it by 1000 ms, so a slow machine only lowers what is left
          expect(left).toBeLessThanOrEqual(49_000)
        } finally {
          setSystemTime()
        }
      })

      test("a sweep that announces two entries posts the rebuild hook once", async () => {
        for (const id of ["a", "b"]) {
          await createEntry(writer(), "posts", post(id))
          await publishEntry(writer(), "posts", id, { version: 1 })
        }
        await runDue(db, log, undefined, { rebuild })
        expect(hooks).toEqual([POST])
      })

      test("each event goes to the webhooks with its path, version and time, the same in a repeat; a delete from the trash too", async () => {
        const at = new Date(Math.floor(Date.now() / 1000) * 1000)
        const later = new Date(at.getTime() + 1000)
        await createEntry(writer(at), "posts", post("a"))
        await publishEntry(writer(at), "posts", "a", { version: 1 })
        await announce(2)
        const body = { site: tenant, collection: "posts", id: "a", path: "/a", previousPaths: [] }
        const published = { ...body, type: "cms.published" as const, version: 2, at: at.toISOString() }
        expect(sent).toEqual([published])
        await db.run`update cms_entries set announced_version = 1 where tenant_id = ${tenant} and id = 'a'`
        await announce(2)
        expect(sent).toEqual([published, published])
        await trashEntry(writer(later), "posts", "a", { version: 2 })
        await deleteEntry(writer(later), "posts", "a", { version: 3 })
        sent.length = 0
        await announce(3)
        const gone = { ...body, version: 3, at: later.toISOString() }
        expect(sent).toEqual([
          { ...gone, type: "cms.unpublished" },
          { ...gone, type: "cms.deleted" },
        ])
        sent.length = 0
        await announce(3)
        expect(sent).toEqual([])
      })

      test("an entry past its unpublish_at is cms.unpublished at that time", async () => {
        const now = new Date(Math.floor(Date.now() / 1000) * 1000)
        const until = new Date(now.getTime() + HOUR)
        await createEntry(writer(now), "posts", post("a"))
        await publishEntry(writer(now), "posts", "a", { version: 1, until })
        await announce(2)
        sent.length = 0
        await announceEntry(db, { tenant, collection: "posts", id: "a", version: 2 }, { expired: true, webhooks })
        expect(sent).toMatchObject([{ type: "cms.unpublished", version: 2, at: until.toISOString() }])
      })

      describe("webhooks the queue does not take", () => {
        const silent = { dev: false, warn: () => {} }
        beforeAll(() => configureAppKey(btoa("k".repeat(32)), silent))
        afterAll(() => configureAppKey(undefined, silent))
        beforeEach(async () => {
          queued.length = 0
          refused = () => true
        })
        afterEach(() => void setSystemTime())

        const SECRET = `whsec_${btoa("s".repeat(32))}`
        const queued: Array<{ to: string; secret: string; body: EntryWebhook }> = []
        let refused: (to: string) => boolean
        const notify: Notify = async ([to], _name, body) => {
          if (refused(to!.id)) throw new Error("the queue is down")
          queued.push({ to: to!.id, secret: to!.webhook.secret, body })
        }
        const sender = createWebhooks({
          database: () => db,
          notify,
          log: () => log,
        })
        const hookOf = (path: string, secret = SECRET) => ({
          url: `https://hooks.example.com/${path}`,
          secret,
          events: ["published", "unpublished", "deleted"],
        })
        const webhooksOf = async (site: string, webhooks: Webhook[]) => {
          await db.run`delete from cms_tenants where id = ${site}`
          await db.run`${statement(
            (bind, dialect) =>
              `insert into cms_tenants (id, slug, name, status, settings, created_at) values (${bind(site)}, ${bind(site)}, ${bind(site)}, 'active', ${bindJson(bind, dialect, { webhooks })}, ${bind(new Date())})`,
          )}`
          return webhooks
        }
        const kept = async () =>
          (
            await db.sql<{
              tenant_id: string
              attempts: number | string
            }>`select tenant_id, attempts from cms_retries order by tenant_id, next_at`
          ).map(({ tenant_id, attempts }) => [tenant_id, Number(attempts)])
        const later = (minutes: number) => setSystemTime(new Date(Date.now() + minutes * MINUTE))
        const until = () => Date.now() + 5000

        test("they hold back no event, search ask or mark, repeat none of them, and the sweep queues only them", async () => {
          const [down, up] = await webhooksOf(tenant, await checkWebhooks([hookOf("down"), hookOf("up")], []))
          refused = (to) => to === `${tenant}/${down!.id}`
          const asked: string[] = []
          const options = { search: async (site: string) => void (site === tenant && asked.push(site)), log }
          await createEntry(writer(), "posts", post("a"))
          await publishEntry(writer(), "posts", "a", { version: 1 })
          const announcement = { tenant, collection: "posts", id: "a", version: 2 }
          await announceEntry(db, announcement, { ...options, webhooks: sender.send, rebuild })
          await announceEntry(db, announcement, { ...options, webhooks: sender.send, rebuild })
          expect([emitted.length, asked.length, hooks.length]).toEqual([1, 1, 1])
          expect(Number((await row("a"))!.announced_version)).toBe(2)
          expect(queued.map(({ to }) => to)).toEqual([`${tenant}/${up!.id}`])
          expect(await kept()).toEqual([[tenant, 1]])
          expect(logged).toEqual([
            [
              "Error: the queue is down",
              `cms: webhook ${down!.id} of site ${tenant} could not be queued; cms:due tries again in 1 minute`,
            ],
          ])
          const stored = JSON.stringify(await db.sql`select * from cms_retries`)
          for (const hidden of ["whsec_", down!.secret, "hooks.example.com"]) expect(stored).not.toContain(hidden)
          refused = () => false
          const sweep = () => runDue(db, log, undefined, { webhooks: sender, rebuild })
          await sweep()
          expect(queued).toHaveLength(1)
          later(1)
          await sweep()
          await sweep()
          expect(queued.map(({ to }) => to)).toEqual([up, down].map((webhook) => `${tenant}/${webhook!.id}`))
          expect(JSON.stringify(queued[1]!.body)).toBe(JSON.stringify(queued[0]!.body))
          expect(await kept()).toEqual([])
          expect([emitted.length, hooks.length]).toEqual([1, 1])
        })

        test("an expired entry whose webhook is not queued is announced once, and so are those after it", async () => {
          await webhooksOf(tenant, await checkWebhooks([hookOf("a")], []))
          const now = new Date(Math.floor(Date.now() / 1000) * 1000)
          for (const id of ["a", "b"]) {
            await createEntry(writer(now), "posts", post(id))
            await publishEntry(writer(now), "posts", id, { version: 1, until: new Date(now.getTime() + HOUR) })
          }
          for (const announcement of announced.splice(0)) await announceEntry(db, announcement)
          emitted.length = 0
          const after = new Date(now.getTime() + 2 * HOUR)
          const sweep = (at: Date, since: Date) =>
            sweepDue(db, { now: at, since: { at: since }, webhooks: sender.send, log })
          expect(await sweep(after, now)).toEqual({ at: after })
          await sweep(new Date(after.getTime() + MINUTE), after)
          expect(emitted.flatMap(([, event]) => (event.tenant === tenant ? [event.id] : []))).toEqual(["a", "b"])
          expect(await kept()).toEqual([
            [tenant, 1],
            [tenant, 1],
          ])
        })

        const body = (site: string, id = "a"): EntryWebhook => ({
          type: "cms.published",
          site,
          collection: "posts",
          id,
          version: 2,
          path: null,
          previousPaths: [],
          at: "2026-12-18T10:00:00.000Z",
        })

        test("one is tried after growing waits without a line, and dropped after 24 hours with one line for all of its webhook", async () => {
          const [webhook] = await webhooksOf(tenant, await checkWebhooks([hookOf("a")], []))
          let tries = 0
          refused = () => {
            tries++
            return true
          }
          setSystemTime(new Date(1_800_000_000_000))
          await sender.send(body(tenant))
          await sender.send(body(tenant))
          expect(await kept()).toEqual([[tenant, 1]])
          await sender.send(body(tenant, "b"))
          logged.length = tries = 0
          const minutes: number[] = []
          for (let minute = 1; minute <= 24 * 60; minute++) {
            later(1)
            const before = tries
            await dropOldWebhooks(db, { until: until(), log })
            await sender.again({ until: until() })
            if (tries > before) minutes.push(minute)
            if (minute === 24 * 60 - 1) expect(await kept()).toHaveLength(2)
          }
          expect(minutes.slice(0, 8)).toEqual([1, 3, 7, 15, 31, 63, 123, 183])
          expect(await kept()).toEqual([])
          const gaveUp = `cms: gave up on webhook ${webhook!.id} of site ${tenant} after 24 hours; events not sent: 2`
          expect(logged).toEqual([["", gaveUp]])
        })

        test("without HAMUR_KEY one is kept, and sent once the deployment has the key", async () => {
          await webhooksOf(tenant, await checkWebhooks([hookOf("a")], []))
          refused = () => false
          configureAppKey(undefined, silent)
          await sender.send(body(tenant))
          configureAppKey(btoa("k".repeat(32)), silent)
          expect([queued.length, await kept()]).toEqual([0, [[tenant, 1]]])
          later(1)
          await sender.again({ until: until() })
          expect([queued.length, await kept()]).toEqual([1, []])
        })

        test("one of a removed webhook is dropped, and one whose secret changed is signed with the new one", async () => {
          const webhooks = await webhooksOf(tenant, await checkWebhooks([hookOf("gone"), hookOf("kept")], []))
          await sender.send(body(tenant))
          expect(await kept()).toHaveLength(2)
          const { id } = webhooks[1]!
          const secret = `whsec_${btoa("n".repeat(32))}`
          await webhooksOf(tenant, await checkWebhooks([{ ...hookOf("kept", secret), id }], webhooks))
          refused = () => false
          later(1)
          await sender.again({ until: until() })
          expect(queued).toEqual([{ to: `${tenant}/${id}`, secret, body: body(tenant) }])
          expect(await kept()).toEqual([])
        })

        test("one is not queued when its 24 hours or the time of the sweep ended as the settings were read", async () => {
          await webhooksOf(tenant, await checkWebhooks([hookOf("a")], []))
          await sender.send(body(tenant))
          refused = () => false
          let wait = 0
          const slow = createWebhooks({
            database: () =>
              new Proxy(db, {
                get: (target, key) =>
                  key === "first"
                    ? async (strings: TemplateStringsArray, ...values: never[]) => {
                        const found = await target.first(strings, ...values)
                        setSystemTime(new Date(Date.now() + wait))
                        return found
                      }
                    : Reflect.get(target, key),
              }),
            notify,
            log: () => log,
          })
          later(1)
          wait = 5000
          await slow.again({ until: until() })
          expect([queued, await kept()]).toEqual([[], [[tenant, 1]]])
          later(24 * 60 - 2)
          wait = MINUTE
          await slow.again({ until: Date.now() + 2 * MINUTE })
          expect([queued, await kept()]).toEqual([[], [[tenant, 1]]])
          wait = 0
        })

        test("a site with many of them does not hold up another site's", async () => {
          const other = `${tenant}-other`
          for (const site of [tenant, other]) await webhooksOf(site, await checkWebhooks([hookOf("a")], []))
          for (let i = 0; i < 30; i++) await sender.send(body(tenant, `e${i}`))
          setSystemTime(new Date(Date.now() + 1000))
          await sender.send(body(other))
          let slow = 2500
          refused = () => {
            setSystemTime(new Date(Date.now() + slow))
            return false
          }
          later(1)
          await sender.again({ until: until() })
          const sites = queued.map(({ body: { site } }) => site)
          expect(sites.slice(0, 2).toSorted()).toEqual([tenant, other].toSorted())
          expect([sites.length, (await kept()).length]).toEqual([2, 29])
          slow = 0
          await sender.again({ until: until() })
          expect([queued.length, (await kept()).length]).toEqual([22, 9])
          await sender.again({ until: Date.now() })
          expect(await kept()).toHaveLength(9)
          await sender.again({ until: until() })
          expect(await kept()).toEqual([])
        })
      })

      const clock = (minutes: number) => setSystemTime(new Date(Date.now() + minutes * MINUTE))
      const published = async (id: string) => {
        await createEntry(writer(), "posts", post(id))
        await publishEntry(writer(), "posts", id, { version: 1 })
      }
      const failedFor = (wait: string) =>
        `cms: a listener of cms.published failed for posts/a of site ${tenant}; cms:due emits it again in ${wait}`

      test("a listener that throws holds back no webhook, search ask, rebuild or other entry, and its event is tried after growing waits", async () => {
        for (const id of ["a", "b"]) await published(id)
        const tries: number[] = []
        let minute = 0
        listen = ({ id }) => {
          if (id !== "a") return
          tries.push(minute)
          throw new Error("the listener failed")
        }
        const asked: string[] = []
        const search = { ask: async (site: string) => void asked.push(site), sweep: async () => {} }
        const sweep = () => runDue(db, log, search, { rebuild, webhooks: { send: webhooks, again: async () => {} } })
        await sweep()
        expect(emitted.map(([, { id }]) => id)).toEqual(["b"])
        expect(sent.map(({ id }) => id).toSorted()).toEqual(["a", "b"])
        expect([asked, hooks]).toEqual([[tenant, tenant], [POST]])
        expect(Number((await row("a"))!.announced_version)).toBe(2)
        const pass = async (minutes: number) => {
          minute += minutes
          clock(minutes)
          await sweep()
        }
        while (minute < 63) await pass(1)
        while (minute < 23 * 60 + 3) await pass(60)
        expect(tries.slice(0, 8)).toEqual([0, 1, 3, 7, 15, 31, 63, 123])
        expect(logged.slice(0, 3).map(([, line]) => line)).toEqual(
          ["1 minute", "2 minutes", "4 minutes"].map(failedFor),
        )
        expect(await owed()).toHaveLength(1)
        await pass(60)
        expect(await owed()).toEqual([])
        expect(logged.at(-1)).toEqual([
          "Error: the listener failed",
          `cms: gave up on the listeners for posts/a of site ${tenant} after 24 hours; cms.published of version 2 was not emitted`,
        ])
        expect([sent.length, asked.length, hooks.length, emitted.length]).toEqual([2, 2, 1, 1])
      })

      test("an announce that a newer one overtakes emits nothing after it, whether the newer one's events are out or kept", async () => {
        for (const fails of [false, true]) {
          tenant = `t${++seq}`
          emitted.length = 0
          await published("a")
          if (fails) listen = refuse
          let overtaken = false
          const slow = async () => {
            if (overtaken) return
            overtaken = true
            await unpublishEntry(writer(), "posts", "a", { version: 2 })
            await announce(3)
          }
          await announceEntry(db, { tenant, collection: "posts", id: "a", version: 2 }, { webhooks: slow, log })
          listen = () => {}
          clock(1)
          await runDue(db, log)
          const own = emitted.filter(([, event]) => event.tenant === tenant)
          expect([fails, own.map(([name, { version }]) => [name, version])]).toEqual([fails, [["cms.unpublished", 3]]])
          expect(Number((await row("a"))!.announced_version)).toBe(3)
          expect(await owed()).toEqual([])
        }
      })

      test("an expired entry that is published again while the sweep runs is not told as unpublished after that", async () => {
        const now = new Date(Math.floor(Date.now() / 1000) * 1000)
        for (const [id, hours] of [
          ["a", 1],
          ["b", 2],
        ] as const) {
          await createEntry(writer(now), "posts", post(id))
          await publishEntry(writer(now), "posts", id, { version: 1, until: new Date(now.getTime() + hours * HOUR) })
        }
        await runDue(db, log)
        emitted.length = 0
        clock(3 * 60)
        let again = 0
        const send = async ({ id }: EntryWebhook) => {
          if (id !== "a" || again++) return
          await unpublishEntry(writer(), "posts", "b", { version: 2 })
          await publishEntry(writer(), "posts", "b", { version: 3, until: null })
          await announceEntry(db, { tenant, collection: "posts", id: "b", version: 4 }, { log })
        }
        await runDue(db, log, undefined, { webhooks: { send, again: async () => {} } })
        const own = emitted.filter(([, { id }]) => id === "b")
        expect([again, own.at(-1)?.[0], own.at(-1)?.[1].version]).toEqual([1, "cms.published", 4])
      })

      test("an event that takes over in the 24th hour has waits and 24 hours of its own", async () => {
        await published("a")
        listen = refuse
        await announce(2)
        clock(23 * 60)
        await runDue(db, log)
        await unpublishEntry(writer(), "posts", "a", { version: 2 })
        await announce(3)
        logged.length = 0
        for (const minutes of [61, 1, 2]) {
          clock(minutes)
          await runDue(db, log)
        }
        expect(logged.map(([, line]) => line)).toEqual(
          ["1 minute", "2 minutes", "4 minutes"].map((wait) => failedFor(wait).replace("published", "unpublished")),
        )
        clock(22 * 60)
        await runDue(db, log)
        expect(await owed()).toHaveLength(1)
        clock(2 * 60)
        await runDue(db, log)
        expect(await owed()).toEqual([])
        expect(logged.at(-1)![1]).toBe(
          `cms: gave up on the listeners for posts/a of site ${tenant} after 24 hours; cms.unpublished of version 3 was not emitted`,
        )
        expect(emitted).toEqual([])
      })

      test("a listener that never settles holds up neither the other steps of a sweep nor the next sweep, which repeats nothing", async () => {
        const now = new Date(Math.floor(Date.now() / 1000) * 1000)
        for (const [id, hours] of [
          ["a", 1],
          ["b", 2],
          ["c", 3],
        ] as const) {
          await createEntry(writer(now), "posts", post(id))
          await publishEntry(writer(now), "posts", id, { version: 1, until: new Date(now.getTime() + hours * HOUR) })
        }
        await runDue(db, log)
        emitted.length = 0
        clock(4 * 60)
        listen = ({ id }) => (id === "b" ? new Promise<void>(() => {}) : undefined)
        const asked: string[] = []
        const steps: string[] = []
        const sweep = () =>
          runDue(
            db,
            log,
            { ask: async (site) => void asked.push(site), sweep: async () => void steps.push("search") },
            {
              webhooks: { send: webhooks, again: async () => void steps.push("webhooks") },
              rebuild,
              listenerWait: 500,
            },
          )
        expect(await sweep()).toBe(true)
        const names = (events: Array<{ id: string }>) => events.map(({ id }) => id)
        expect([names(emitted.map(([, event]) => event)), names(sent)]).toEqual([["a"], ["a", "b", "c"]])
        expect([steps, hooks, asked.length]).toEqual([["webhooks", "search"], [POST], 3])
        expect(await owed()).toEqual([
          [tenant, "listeners", 1],
          [tenant, "listeners", 1],
        ])
        clock(1.5)
        await sweep()
        expect(steps).toHaveLength(4)
        listen = () => {}
        clock(2.5)
        await sweep()
        expect(names(emitted.map(([, event]) => event)).toSorted()).toEqual(["a", "b", "c"])
        expect([names(sent), hooks, await owed()]).toEqual([["a", "b", "c"], [POST], []])
      })

      test("a slow listener that ends after the sweep went on takes its event out of the row", async () => {
        await published("a")
        const end = Promise.withResolvers<void>()
        listen = () => end.promise
        await runDue(db, log, undefined, { listenerWait: 5 })
        expect([emitted.length, await owed()]).toEqual([0, [[tenant, "listeners", 1]]])
        end.resolve()
        for (let i = 0; i < 100 && (await owed()).length; i++) await Bun.sleep(5)
        expect([emitted.length, await owed()]).toEqual([1, []])
        clock(2)
        await runDue(db, log)
        expect(emitted).toHaveLength(1)
      })

      test("an expiry whose announce failed is told later with its own version and time, whatever was written meanwhile", async () => {
        const now = new Date(Math.floor(Date.now() / 1000) * 1000)
        const until = new Date(now.getTime() + HOUR)
        const end = { type: "cms.unpublished", version: 2, at: until.toISOString() }
        const written = {
          nothing: async () => {},
          unpublish: async (id: string) => void (await unpublishEntry(writer(), "posts", id, { version: 2 })),
          publish: async (id: string) => {
            await unpublishEntry(writer(), "posts", id, { version: 2 })
            await publishEntry(writer(), "posts", id, { version: 3, until: null })
          },
          delete: async (id: string) => {
            await trashEntry(writer(), "posts", id, { version: 2 })
            await deleteEntry(writer(), "posts", id, { version: 3 })
          },
        }
        for (const [id, write] of Object.entries(written)) {
          setSystemTime(now)
          await useStorage("data").removeItem("cms:due:since")
          await db.run`delete from cms_entries`
          tenant = `t${++seq}`
          await createEntry(writer(now), "posts", post(id))
          await publishEntry(writer(now), "posts", id, { version: 1, until })
          const sweep = (on = db) => runDue(on, log, undefined, { webhooks: { send: webhooks, again: async () => {} } })
          await sweep()
          emitted.length = sent.length = 0
          clock(61)
          let refused = 0
          const failing = new Proxy(db, {
            get: (target, key) =>
              key === "first"
                ? (strings: TemplateStringsArray, ...values: unknown[]) =>
                    strings[0]!.startsWith("SELECT announced_version") && values[0] === tenant
                      ? (refused++, Promise.reject(new Error("the tag storage is down")))
                      : Reflect.get(target, key).call(target, strings, ...(values as never[]))
                : Reflect.get(target, key),
          })
          await sweep(failing)
          expect([id, refused, sent]).toEqual([id, 1, []])
          await write(id)
          const last = (await row(id))?.version ?? 4
          await announceEntry(db, { tenant, collection: "posts", id, version: Number(last) }, { webhooks, log })
          clock(1)
          await sweep()
          const told = sent.filter((body) => body.version === 2)
          expect([id, told.map(({ type, version, at }) => ({ type, version, at }))]).toEqual([id, [end as never]])
          expect([id, emitted.map(([name, event]) => [name, event.version])]).toEqual([
            id,
            [id === "publish" ? ["cms.published", 4] : ["cms.unpublished", 2]],
          ])
          expect(await owed()).toEqual([])
        }
      })

      describe("an entry last announced as live whose unpublish_at passed before the next write", () => {
        const at = (id: string, version: number) => [writer(), "posts", id, { version }] as const
        const ways: Record<string, { write: (id: string) => Promise<unknown>; version: number; then?: string[] }> = {
          unpublish: { write: (id) => unpublishEntry(...at(id, 2)), version: 3 },
          archive: { write: (id) => archiveEntry(...at(id, 2)), version: 3 },
          trash: { write: (id) => trashEntry(...at(id, 2)), version: 3 },
          delete: {
            write: async (id) => {
              await trashEntry(...at(id, 2))
              await deleteEntry(...at(id, 3))
            },
            version: 3,
            then: ["cms.deleted 3"],
          },
          republish: {
            write: async (id) => {
              await unpublishEntry(...at(id, 2))
              await publishEntry(writer(), "posts", id, { version: 3, until: null })
            },
            version: 4,
            then: ["cms.published 4"],
          },
        }
        for (const [way, { write, version, then = [] }] of Object.entries(ways))
          for (const first of ["the write", "the sweep", "a sweep before the write"])
            test(`is told to have ended once: ${way}, announced by ${first}`, async () => {
              const now = new Date(Math.floor(Date.now() / 1000) * 1000)
              const until = new Date(now.getTime() + HOUR)
              const sweep = () => runDue(db, log, undefined, { webhooks: { send: webhooks, again: async () => {} } })
              await createEntry(writer(now), "posts", post("a"))
              await publishEntry(writer(now), "posts", "a", { version: 1, until })
              await sweep()
              emitted.length = sent.length = 0
              clock(61)
              if (first === "a sweep before the write") await sweep()
              await write("a")
              if (first === "the write")
                await announceEntry(db, { tenant, collection: "posts", id: "a", version }, { webhooks, log })
              await sweep()
              clock(2)
              await sweep()
              expect(sent.map((body) => `${body.type} ${body.version}`)).toEqual(["cms.unpublished 2", ...then])
              expect(sent[0]!.at).toBe(until.toISOString())
              const last = way === "republish" ? "cms.published 4" : "cms.unpublished 2"
              expect(`${emitted.at(-1)![0]} ${emitted.at(-1)![1].version}`).toBe(last)
              expect(emitted).toHaveLength(first === "a sweep before the write" && way === "republish" ? 2 : 1)
            })

        test("is told to have ended once when an edit, a sweep and an unpublish follow", async () => {
          const now = new Date(Math.floor(Date.now() / 1000) * 1000)
          await createEntry(writer(now), "posts", post("a"))
          await publishEntry(writer(now), "posts", "a", { version: 1, until: new Date(now.getTime() + HOUR) })
          await announce(2)
          sent.length = emitted.length = 0
          clock(61)
          await updateEntry(writer(), "posts", "a", { version: 2, data: { title: "Edited" } })
          await useStorage("data").setItem("cms:due:since", { at: now.toISOString() })
          await runDue(db, log, undefined, { webhooks: { send: webhooks, again: async () => {} } })
          await unpublishEntry(writer(), "posts", "a", { version: 3 })
          await announce(4)
          expect(sent.map(({ type, version }) => [type, version])).toEqual([["cms.unpublished", 2]])
          expect(emitted).toHaveLength(1)
        })

        test("is told that visitors read the file entry under its row again", async () => {
          const now = new Date(Math.floor(Date.now() / 1000) * 1000)
          const until = new Date(now.getTime() + HOUR)
          const files = async () => [{ id: "a", path: "/file" }] as never
          await createEntry(writer(now), "posts", post("a"))
          await publishEntry(writer(now), "posts", "a", { version: 1, until })
          await announceEntry(db, { tenant, collection: "posts", id: "a", version: 2 }, { files, log })
          clock(61)
          await unpublishEntry(writer(), "posts", "a", { version: 2 })
          await announceEntry(db, { tenant, collection: "posts", id: "a", version: 3 }, { files, webhooks, log })
          expect(sent.map(({ type, version, path, at }) => [type, version, path, at])).toEqual([
            ["cms.published", 2, "/file", until.toISOString()],
          ])
        })

        test("two announces of its end at once tell the listeners once, and the webhooks with one body", async () => {
          const now = new Date(Math.floor(Date.now() / 1000) * 1000)
          await createEntry(writer(now), "posts", post("a"))
          await publishEntry(writer(now), "posts", "a", { version: 1, until: new Date(now.getTime() + HOUR) })
          await announce(2)
          emitted.length = sent.length = 0
          clock(61)
          const end = () =>
            announceEntry(db, { tenant, collection: "posts", id: "a", version: 2 }, { expired: true, webhooks, log })
          await Promise.all([end(), end()])
          await end()
          expect(new Set(sent.map((body) => JSON.stringify(body))).size).toBe(1)
          expect(emitted.map(([name, { version }]) => [name, version])).toEqual([["cms.unpublished", 2]])
        })
      })

      test("an entry that was public only between two sweeps is told to have ended once, whether an editor or the sweep comes next", async () => {
        for (const next of ["an unpublish", "an edit", "the sweep"]) {
          setSystemTime()
          tenant = `t${++seq}`
          await db.run`delete from cms_entries`
          const now = new Date(Math.floor(Date.now() / 1000) * 1000)
          const at = new Date(now.getTime() + HOUR)
          const until = new Date(at.getTime() + 5 * MINUTE)
          const sweep = () => runDue(db, log, undefined, { webhooks: { send: webhooks, again: async () => {} } })
          await createEntry(writer(now), "posts", post("a"))
          await publishEntry(writer(now), "posts", "a", { version: 1, at, until })
          await sweep()
          emitted.length = sent.length = 0
          clock(66)
          if (next === "an unpublish") await unpublishEntry(writer(), "posts", "a", { version: 2 })
          if (next === "an edit") await updateEntry(writer(), "posts", "a", { version: 2, data: { title: "Edited" } })
          if (next !== "the sweep") await announce(3)
          await sweep()
          clock(2)
          await sweep()
          const told = sent.map(({ type, version, at }) => [type, version, at])
          expect([next, told]).toEqual([next, [["cms.unpublished", 2, until.toISOString()]]])
          expect([next, emitted.map(([name]) => name)]).toEqual([next, ["cms.unpublished"]])
        }
      })

      test("an entry that was never public has no end, and the sweep goes on to the next one", async () => {
        const now = new Date(Math.floor(Date.now() / 1000) * 1000)
        const in30 = new Date(now.getTime() + 30 * MINUTE)
        await createEntry(writer(now), "posts", post("never"))
        await publishEntry(writer(now), "posts", "never", { version: 1, until: new Date(now.getTime() - HOUR) })
        await createEntry(writer(now), "posts", post("empty"))
        await publishEntry(writer(now), "posts", "empty", {
          version: 1,
          at: new Date(in30.getTime() + HOUR),
          until: in30,
        })
        await createEntry(writer(now), "posts", post("cancelled"))
        const at = new Date(now.getTime() + 2 * HOUR)
        await publishEntry(writer(now), "posts", "cancelled", { version: 1, at, until: new Date(at.getTime() + HOUR) })
        await unpublishEntry(writer(now), "posts", "cancelled", { version: 2 })
        await createEntry(writer(now), "posts", post("ends"))
        await publishEntry(writer(now), "posts", "ends", { version: 1, until: in30 })
        await useStorage("data").removeItem("cms:due:since")
        clock(4 * 60)
        const swept = new Date()
        await runDue(db, log, undefined, { webhooks: { send: webhooks, again: async () => {} } })
        expect(sent.map(({ id, type }) => [id, type])).toEqual([
          ["ends", "cms.published"],
          ["ends", "cms.unpublished"],
        ])
        const cursor = (await useStorage("data").getItem("cms:due:since")) as { at: string; entry?: unknown }
        expect([Date.parse(cursor.at) >= swept.getTime(), cursor.entry]).toEqual([true, undefined])
        expect(await owed()).toEqual([])
      })

      test("an entry that owes 30 deletes and 118 ends is announced at once", async () => {
        await createEntry(writer(), "posts", post("a"))
        const from = Date.now() - 4 * HOUR
        const isoAt = (minutes: number) => new Date(from + minutes * MINUTE)
        const revision = (version: number) =>
          statement(
            (bind, dialect) =>
              `insert into cms_revisions (tenant_id, collection, entry_id, version, entry, created_at) values (${bind(tenant)}, 'posts', 'a', ${bind(version)}, ${bindJson(bind, dialect, { status: "published", path: "/a", hidden: 0, trashed_at: null, published_at: isoAt(version), unpublish_at: isoAt(version + 0.5) })}, ${bind(isoAt(version))})`,
          )
        await db.batch([
          ...Array.from({ length: 119 }, (_, index) => db.run`${revision(index + 2)}`),
          ...Array.from(
            { length: 30 },
            (_, index) =>
              db.run`insert into cms_deletes (tenant_id, collection, entry_id, version, announced_version) values (${tenant}, 'posts', 'a', ${index + 1}, ${index + 1})`,
          ),
          db.run`update cms_entries set version = 120, announced_version = 1 where tenant_id = ${tenant}`,
        ])
        await announce(120)
        expect(sent.filter(({ type }) => type === "cms.unpublished")).toHaveLength(118)
        expect(emitted.map(([name, { version }]) => [name, version])).toEqual([["cms.published", 120]])
        expect(Number((await row("a"))!.announced_version)).toBe(120)
        expect(await db.sql`select version from cms_deletes where tenant_id = ${tenant}`).toEqual([])
        const ended = await db.sql`select version from cms_revisions where tenant_id = ${tenant} and end_announced = 1`
        expect(ended).toHaveLength(118)
      })

      test("an announce that is held up before its listeners emits nothing after a later event", async () => {
        for (const swept of [true, false]) {
          setSystemTime()
          tenant = `t${++seq}`
          emitted.length = 0
          await published("a")
          const held = {
            ask: async () => {},
            post: async () => {
              await unpublishEntry(writer(), "posts", "a", { version: 2 })
              await announceEntry(db, { tenant, collection: "posts", id: "a", version: 3 }, { log })
              if (!swept) return
              clock(1.1)
              await runDue(db, log)
            },
          }
          await announceEntry(db, { tenant, collection: "posts", id: "a", version: 2 }, { rebuild: held, log })
          const own = emitted.filter(([, event]) => event.tenant === tenant)
          expect([swept, own.map(([name, { version }]) => [name, version])]).toEqual([swept, [["cms.unpublished", 3]]])
          expect(await owed()).toEqual([])
        }
      })

      test("an unpublish_at that passes while the announce of its publish waits for its next try is told too", async () => {
        const now = new Date(Math.floor(Date.now() / 1000) * 1000)
        const until = new Date(now.getTime() + MINUTE / 2)
        await createEntry(writer(now), "posts", post("a"))
        await publishEntry(writer(now), "posts", "a", { version: 1, until })
        const failing = new Proxy(db, {
          get: (target, key) =>
            key === "first" ? () => Promise.reject(new Error("the tag storage is down")) : Reflect.get(target, key),
        })
        await runDue(failing, log)
        clock(0.7)
        await runDue(db, log, undefined, { webhooks: { send: webhooks, again: async () => {} } })
        expect([sent, await owed()]).toEqual([[], [[tenant, "announce", 1]]])
        await unpublishEntry(writer(), "posts", "a", { version: 2 })
        clock(1)
        await runDue(db, log, undefined, { webhooks: { send: webhooks, again: async () => {} } })
        expect(sent.map(({ type, version, at }) => [type, version, at])).toEqual([
          ["cms.published", 2, now.toISOString()],
          ["cms.unpublished", 2, until.toISOString()],
        ])
        expect(emitted.map(([name]) => name)).toEqual(["cms.unpublished"])
        expect(await owed()).toEqual([])
      })

      test("an end whose announce failed is sent again with the same body, also when the file has another path by then", async () => {
        const now = new Date(Math.floor(Date.now() / 1000) * 1000)
        const by = { ...mixedWriter(), now }
        await useStorage("data").removeItem("cms:due:since")
        await updateEntry(by, "docs", "setup", { version: 0, path: "/start" })
        await publishEntry(by, "docs", "setup", { version: 1, until: new Date(now.getTime() + HOUR) })
        const sweep = (on = db) =>
          runDue(on, log, undefined, { files, webhooks: { send: webhooks, again: async () => {} } })
        await sweep()
        emitted.length = sent.length = 0
        clock(61)
        const failing = new Proxy(db, {
          get: (target, key) =>
            key === "batch" ? () => Promise.reject(new Error("the database is down")) : Reflect.get(target, key),
        })
        await sweep(failing)
        docFiles = [{ ...doc("setup", "Setup", "Install"), path: "/moved" } as ContentEntry]
        clock(2)
        await sweep()
        expect(sent.map(({ path, previousPaths }) => [path, previousPaths])).toEqual([
          ["/setup", ["/start"]],
          ["/setup", ["/start"]],
        ])
        expect(JSON.stringify(sent[1])).toBe(JSON.stringify(sent[0]))
        expect(emitted.map(([, { path, previousPaths }]) => [path, previousPaths])).toEqual([["/setup", ["/start"]]])
        expect(await owed()).toEqual([])
      })

      test("an announce whose revalidation fails waits 1, 2 and 4 minutes and leaves the others alone", async () => {
        for (const id of ["a", "b"]) await published(id)
        let minute = 0
        const tries: number[] = []
        const failing = new Proxy(db, {
          get: (target, key) =>
            key === "first"
              ? (strings: TemplateStringsArray, ...values: unknown[]) => {
                  if (strings[0]!.startsWith("SELECT announced_version") && values[2] === "a") {
                    tries.push(minute)
                    return Promise.reject(new Error("the tag storage is down"))
                  }
                  return Reflect.get(target, key).call(target, strings, ...(values as never[]))
                }
              : Reflect.get(target, key),
        })
        for (; minute < 16; minute++) {
          await runDue(failing, log)
          clock(1)
        }
        expect(tries).toEqual([0, 1, 3, 7, 15])
        expect(emitted.map(([, { id }]) => id)).toEqual(["b"])
        const line = (wait: string) =>
          `cms: posts/a of site ${tenant} could not be announced; cms:due tries again in ${wait}`
        expect(logged.slice(0, 3).map(([, message]) => message)).toEqual(
          ["1 minute", "2 minutes", "4 minutes"].map(line),
        )
        clock(60)
        await runDue(db, log)
        expect(emitted.map(([, { id }]) => id)).toEqual(["b", "a"])
        expect([await owed(), Number((await row("a"))!.announced_version)]).toEqual([[], 2])
      })

      test("100 entries one site owes leave the first tries to another site's", async () => {
        listen = refuse
        const first = tenant
        const at = new Date().toISOString()
        for (let i = 0; i < 100; i++) {
          const entry = { collection: "posts", id: `e${i}` }
          const where = { path: null, previousPaths: [] }
          const event: EntryWebhook = { type: "cms.published", site: first, ...entry, version: 2, ...where, at }
          await keepRetry(db, await listenersId({ tenant: first, ...entry }), "listeners", keptBody(event))
        }
        clock(0.5)
        tenant = `t${++seq}`
        await published("other")
        await runDue(db, { error: () => {} })
        const tried: string[] = []
        listen = ({ tenant: site }) => {
          tried.push(site)
          setSystemTime(new Date(Date.now() + 3000))
        }
        clock(2)
        await runDue(db, log)
        expect(tried.slice(0, 2).toSorted()).toEqual([first, tenant].toSorted())
      })

      test("a publish never announced before its unpublish_at passed is told to the webhooks before its end, and its end alone to the listeners", async () => {
        const now = new Date(Math.floor(Date.now() / 1000) * 1000)
        const until = new Date(now.getTime() + HOUR)
        await createEntry(writer(now), "posts", post("a"))
        await publishEntry(writer(now), "posts", "a", { version: 1, until })
        clock(120)
        await announceEntry(db, { tenant, collection: "posts", id: "a", version: 2 }, { expired: true, webhooks })
        await announce(2)
        expect(emitted.map(([name]) => name)).toEqual(["cms.unpublished"])
        expect(sent.map(({ type, at }) => [type, at])).toEqual([
          ["cms.published", now.toISOString()],
          ["cms.unpublished", until.toISOString()],
        ])
      })

      test("an announce that stops at any of its steps loses nothing and repeats a webhook only with the same body", async () => {
        const run = async (stopAt: number) => {
          tenant = `t${++seq}`
          await published("gone")
          await trashEntry(writer(), "posts", "gone", { version: 2 })
          await deleteEntry(writer(), "posts", "gone", { version: 3 })
          emitted.length = sent.length = logged.length = 0
          hooks = []
          let steps = 0
          const alive = () => {
            if (steps++ >= stopAt) throw new Error("the process stopped")
          }
          const guarded = <T extends object>(target: T): T =>
            new Proxy(target, {
              get: (_, key) => {
                const value = Reflect.get(target, key) as unknown
                return typeof value === "function"
                  ? (...args: unknown[]) => {
                      alive()
                      return value.apply(target, args)
                    }
                  : value
              },
            })
          const asked: string[] = []
          const ask = async (site: string) => {
            alive()
            asked.push(site)
          }
          const tell = async (body: EntryWebhook) => {
            alive()
            sent.push(body)
          }
          const hooked = {
            ask: async () => {
              alive()
              await rebuild.ask()
            },
            post: async () => {
              alive()
              await rebuild.post()
            },
          }
          listen = alive
          await announceEntry(
            guarded(db),
            { tenant, collection: "posts", id: "gone", version: 3 },
            { search: ask, webhooks: tell, rebuild: hooked, log },
          ).catch(() => {})
          listen = () => {}
          for (let minute = 0; minute < 3; minute++) {
            await runDue(
              db,
              log,
              { ask: async (site) => void asked.push(site), sweep: async () => {} },
              { webhooks: { send: webhooks, again: async () => {} }, rebuild },
            )
            clock(1)
          }
          const types: Array<EntryWebhook["type"]> = ["cms.published", "cms.unpublished", "cms.deleted"]
          const own = <T extends { tenant?: string; site?: string }>(list: T[]) =>
            list.filter(({ tenant: one, site }) => (one ?? site) === tenant)
          const bodies = [...new Set(own(sent).map((body) => JSON.stringify(body)))].map(
            (body) => (JSON.parse(body) as EntryWebhook).type,
          )
          expect([stopAt, bodies]).toEqual([stopAt, types])
          // an event whose listeners ran just before the stop is emitted once more
          const names = emitted.map(([name]) => name)
          expect([stopAt, names.filter((name, at) => name !== names[at - 1])]).toEqual([stopAt, types.slice(1, 2)])
          expect(names.length).toBeLessThan(3)
          expect([stopAt, asked.includes(tenant), hooks.length > 0]).toEqual([stopAt, true, true])
          const posts = hooks.length
          clock(61)
          await runDue(db, log, undefined, { rebuild })
          expect([stopAt, hooks.length]).toEqual([stopAt, posts])
          expect([stopAt, await owed()]).toEqual([stopAt, []])
          expect(await db.sql`select version from cms_deletes where tenant_id = ${tenant}`).toEqual([])
          return steps
        }
        let stopAt = 0
        while ((await run(stopAt)) > stopAt) stopAt++
        expect(stopAt).toBeGreaterThan(12)
      })
    })

    describe("the entries of the plan", () => {
      const full = (limit: number) => ({
        status: 403,
        message: `This site's plan allows ${limit} entries. Delete some or change the plan.`,
      })
      const site = (plan: string) =>
        db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (${tenant}, ${tenant}, ${tenant}, ${plan}, 'active', '{}', ${new Date()})`
      const by = (entries?: number): Writer => ({
        ...mixedWriter(),
        limits: { small: entries === undefined ? {} : { entries }, big: {} },
      })
      const counted = async () =>
        Number(
          (await db.first<{
            value: number | string
          }>`select value from cms_usage where tenant_id = ${tenant} and metric = 'entries'`)!.value,
        )
      /** The counter, once it is what the rows say. */
      const checked = async () => {
        const { n } = (await db.first<{
          n: number | string
        }>`select count(*) as n from cms_entries where tenant_id = ${tenant} and trashed_at is null and hidden = 0`)!
        expect(await counted()).toBe(Number(n))
        return Number(n)
      }

      beforeEach(() => {
        told.length = 0
        tell = (event) => void told.push(event)
      })

      test("50 creates at once at a limit of 10 leave 10 rows, and 80 and 100 % are told once each", async () => {
        await site("small")
        const refused = await Promise.all(
          Array.from({ length: 50 }, (_, index) => failure(createEntry(by(10), "posts", post(`e${index}`)))),
        )
        expect(refused.filter(Boolean)).toEqual(Array.from({ length: 40 }, () => full(10)))
        expect(await checked()).toBe(10)
        expect(told.toSorted((a, b) => a.value - b.value)).toEqual([
          { tenant, metric: "entries", value: 8, limit: 10 },
          { tenant, metric: "entries", value: 10, limit: 10 },
        ])
      })

      test("a threshold is told by the write that reaches it, and again when the count comes back to it", async () => {
        await site("small")
        const values = () => told.map(({ value }) => value)
        for (let index = 1; index <= 7; index++) await createEntry(by(10), "posts", post(`e${index}`))
        expect(values()).toEqual([])
        await createEntry(by(10), "posts", post("e8"))
        expect(values()).toEqual([8])
        await createEntry(by(10), "posts", post("e9"))
        expect(values()).toEqual([8])
        await createEntry(by(10), "posts", post("e10"))
        expect(values()).toEqual([8, 10])
        await trashEntry(by(10), "posts", "e10", { version: 1 })
        await updateEntry(by(10), "posts", "e9", { version: 1, data: { title: "nine" } })
        expect(values()).toEqual([8, 10])
        await restoreEntry(by(10), "posts", "e10", { version: 2 })
        expect(values()).toEqual([8, 10, 10])
      })

      test("a write that reaches both thresholds is told once, and a listener that fails does not fail the write", async () => {
        await site("small")
        tell = (event) => {
          told.push(event)
          throw new Error("the listener failed")
        }
        expect(await createEntry(by(1), "posts", post("a"))).toEqual({ id: "a", version: 1 })
        expect(told).toEqual([{ tenant, metric: "entries", value: 1, limit: 1 }])
        expect(await checked()).toBe(1)
      })

      test("the count follows every write: the trash, a restore, a delete, a file entry edited and hidden, and none that is refused or breaks", async () => {
        await site("big")
        for (const id of ["a", "b"]) await createEntry(by(), "posts", post(id))
        expect(await checked()).toBe(2)
        expect((await failure(createEntry(by(), "posts", post("a"))))!.status).toBe(409)
        expect((await failure(createEntry(by(), "posts", { ...post("c"), path: "/a" })))!.status).toBe(409)
        const broken: Database = {
          ...db,
          batch: ((queries: Parameters<Database["batch"]>[0]) =>
            db.batch([...queries, db.run`insert into cms_none (id) values (1)`])) as unknown as Database["batch"],
        }
        await expect(createEntry({ ...by(), db: broken }, "posts", post("c"))).rejects.toThrow()
        expect(await checked()).toBe(2)

        await trashEntry(by(), "posts", "a", { version: 1 })
        expect(await checked()).toBe(1)
        expect((await failure(trashEntry(by(), "posts", "a", { version: 2 })))!.status).toBe(409)
        expect(await checked()).toBe(1)
        await restoreEntry(by(), "posts", "a", { version: 2 })
        expect(await checked()).toBe(2)
        expect((await failure(restoreEntry(by(), "posts", "a", { version: 3 })))!.status).toBe(409)
        await trashEntry(by(), "posts", "a", { version: 3 })
        await deleteEntry(by(), "posts", "a", { version: 4 })
        expect(await checked()).toBe(1)

        await updateEntry(by(), "docs", "intro", { version: 0, data: { title: "Start here" } })
        expect(await checked()).toBe(2)
        await updateEntry(by(), "docs", "intro", { version: 1, data: { title: "Start" } })
        expect(await checked()).toBe(2)
        await trashEntry(by(), "docs", "intro", { version: 2 })
        expect(await checked()).toBe(1)
        await trashEntry(by(), "docs", "intro", { version: 3 })
        await trashEntry(by(), "docs", "setup", { version: 0 })
        expect(await checked()).toBe(1)
      })

      test("at the limit a restore and the first edit of a file entry are 403 too, and what adds no entry is not", async () => {
        await site("small")
        await createEntry(by(2), "posts", post("a"))
        await trashEntry(by(2), "posts", "a", { version: 1 })
        for (const id of ["b", "c"]) await createEntry(by(2), "posts", post(id))
        expect(await failure(restoreEntry(by(2), "posts", "a", { version: 2 }))).toEqual(full(2))
        expect(await failure(updateEntry(by(2), "docs", "intro", { version: 0, data: { title: "x" } }))).toEqual(
          full(2),
        )
        expect(await failure(createEntry(by(2), "posts", post("b")))).toEqual({
          status: 409,
          message: "posts/b exists already",
        })
        expect(await failure(createEntry(by(2), "posts", { ...post("d"), path: "/b" }))).toEqual({
          status: 409,
          message: "/b is the path of another entry",
        })
        await updateEntry(by(2), "posts", "b", { version: 1, data: { title: "two" } })
        await trashEntry(by(2), "docs", "setup", { version: 0 })
        expect(await checked()).toBe(2)
        await db.run`update cms_tenants set plan = 'big' where id = ${tenant}`
        await restoreEntry(by(2), "posts", "a", { version: 2 })
        expect(await checked()).toBe(3)
      })
    })

    if (options.batches)
      test("every write is one batch: the row, its revision and audit, its media usage where the content changes, its comments where it is deleted for good, and the count of the entries where it moves", async () => {
        options.batches!.length = 0
        await createEntry(writer(), "posts", post("a"))
        await updateEntry(writer(), "posts", "a", { version: 1, data: { title: "b" } })
        await failure(updateEntry(writer(), "posts", "a", { version: 1, data: { title: "c" } }))
        expect(options.batches).toEqual([6, 4])
        await trashEntry(writer(), "posts", "a", { version: 2 })
        await deleteEntry(writer(), "posts", "a", { version: 3 })
        expect(options.batches).toEqual([6, 4, 5, 6])
      })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
const batches: number[] = []
suite(
  "d1 (fake env.DB over bun:sqlite)",
  "sqlite",
  () =>
    openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => {
      const DB = fakeD1()
      const { batch, prepare } = DB
      DB.prepare = (text) => {
        const prepared = prepare(text)
        const bind = prepared.bind.bind(prepared)
        prepared.bind = (...values) => {
          if (values.length > 100) throw new Error("D1_ERROR: too many SQL variables")
          return bind(...values)
        }
        return prepared
      }
      DB.batch = (statements) => {
        batches.push(statements.length)
        return batch(statements)
      }
      return { DB }
    }),
  { batches, exec: true },
)
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_cms_publish")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_publish")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
