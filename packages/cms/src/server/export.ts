import type { BlobStore } from "@hamur/blob"
import type { Database } from "@hamur/db"
import { stringifyMarkdown, type MdRoot } from "hamur/markdown"
import { createError, isHamurError, signURL, useStorage, withLock, type HamurEvent } from "hamur/server"
import { BASE_TENANT, listedTenantId } from "hamur/server/internal"
import { removalBegan } from "./grace.ts"
import { tenantBlobPath } from "./keys.ts"
import { createLeaveOut, entryPart } from "./left-out.ts"
import { iso, readJson, statement, timeOf, type Bind } from "./publish.ts"
import { ARCHIVE, COUNTS, ENTRIES, keyOf, MEDIA, SITE_TABLES, type SiteTable } from "./site-tables.ts"
import { chunksOf, streamOf, tar, type TarFile } from "./tar.ts"
import { sharedOf } from "./shared.ts"
import { settingsOf } from "./tenants.ts"
import { shownWebhooks, webhooksOf } from "./webhooks.ts"

/** The payload of `cms:export`: the site, and the name of the archive it makes. */
export interface ExportRun {
  tenant: string
  name: string
}

/** Where the archives of the app are, and how one is asked for. */
export interface SiteExports {
  store(): BlobStore
  /** Hands a run to `cms:export`. */
  start(run: ExportRun): Promise<void>
}

export interface ExportLog {
  warn(message: string): void
}

export interface ExportContext {
  db: Database
  store: BlobStore
  log: ExportLog
  /** Who reads each collection of `content.config.ts`, which no table says. */
  read?: Readonly<Record<string, string>>
  signal?: AbortSignal
}

/** An archive of a site. */
export interface ListedExport {
  name: string
  bytes: number
  createdAt: string
  /** The signed link to it, which opens for 24 hours. */
  url: string
}

export interface ListedExports {
  /** The newest first. */
  items: ListedExport[]
  /** The archive that was asked for and is not there yet. */
  pending?: string
  /** The last archive asked for, whose run failed. */
  failed?: string
}

/** What `cms:export` was asked for last. */
interface ExportState {
  name: string
  at: string
}

type Row = Record<string, unknown>
type Bytes = Uint8Array<ArrayBuffer>

const LIFETIME = 86_400
/** How long an archive that was asked for counts as being made. */
const PENDING_MS = 3_600_000
/** The bytes of one table held in memory; a larger one is written to the store first, since a tar names a size before the bytes. */
const HELD_MAX = 4 * 1024 * 1024
const NAME = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z\.tar\.gz$/
/** The metadata of an archive made of a deleted site: the `deleted_at` read before the first row, so it holds all the site had. */
const DELETED_AT = "deleted-at"
const EMPTY: MdRoot = ["root", {}]
const TENANT: SiteTable = { name: "cms_tenants", key: [], json: ["settings"] }
/** The tables whose rows of a site with a database of its own stay in the shared one, and those with rows in both. */
const SHARED = new Set([TENANT.name, "cms_domains", "cms_memberships", "cms_invites"])
const SPLIT = new Set(["cms_audit", "cms_usage"])

/** The audit rows of the base site that name other sites, which its log shows to the platform role alone. */
const isOfPlatform = (tenant: string, { name }: SiteTable, row: Row): boolean =>
  tenant === BASE_TENANT && name === "cms_audit" && row.action === "platform"

/** Where the rows of a table are: `db`, the shared database beside it, or both. */
function holdersOf(db: Database, name: string): Database[] {
  const common = sharedOf(db)
  if (common === db) return [db]
  return SHARED.has(name) ? [common] : SPLIT.has(name) ? [common, db] : [db]
}

const encoder = new TextEncoder()
const part = (value: string) => encodeURIComponent(value)
const stateKey = (tenant: string) => `cms:export:${part(tenant)}`
/** Set when a run fails: a key of its own, so a late run never writes over what was asked for since. */
const failedKey = ({ tenant, name }: ExportRun) => `cms:export-failed:${part(tenant)}:${name}`

/** What a link to an archive of `tenant` is signed for. */
export const exportPurpose = (tenant: string): string => `cms-export:${tenant}`

/** The blob path of an archive. */
export const exportFile = ({ tenant, name }: ExportRun): string => tenantBlobPath(tenant, "exports", name)

/** The archive of a site asked for at `at`; names sort by their time. */
export const exportName = (at: Date): string => `${at.toISOString().replace(/[:.]/g, "-")}.tar.gz`

export const isExportName = (name: string): boolean => NAME.test(name)

/** The link to an archive below `api`, the URL path of the admin's API. */
export const exportLink = (api: string, { tenant, name }: ExportRun): Promise<string> =>
  signURL(`${api}/exports/${part(tenant)}/${name}`, { ttl: LIFETIME, purpose: exportPurpose(tenant) })

async function* rowsOf(
  { db, signal }: Pick<ExportContext, "db" | "signal">,
  tenant: string,
  table: SiteTable,
): AsyncGenerator<Row, void> {
  const { name, key, large } = table
  const size = large ? 20 : 500
  const columns = key.join(", ")
  let after: Array<string | number> | undefined
  for (;;) {
    signal?.throwIfAborted()
    const past = (bind: Bind) => (after ? ` AND (${columns}) > (${after.map((value) => bind(value)).join(", ")})` : "")
    const rows = await db.sql<Row>`${statement(
      (bind) =>
        `SELECT * FROM ${name} WHERE ${name === TENANT.name ? "id" : "tenant_id"} = ${bind(tenant)}${past(bind)}${key.length ? ` ORDER BY ${columns}` : ""} LIMIT ${size}`,
    )}`
    yield* rows
    const last = rows.at(-1)
    if (!last || rows.length < size || !key.length) return
    after = keyOf(table, last)
  }
}

/** A row as every dialect exports it: its JSON as JSON, its dates as ISO text and no column that opens something. */
function shownRow(dialect: Database["dialect"], { name, json = [], secrets = [] }: SiteTable, row: Row): Row {
  const shown = Object.entries(row)
    .filter(([column]) => !secrets.includes(column))
    .map(([column, value]): [string, unknown] => {
      if (value === null || value === undefined) return [column, null]
      if (json.includes(column)) return [column, readJson(dialect, value)]
      if (column === "at" || column.endsWith("_at")) return [column, iso(value)]
      return [column, COUNTS.has(column) ? Number(value) : value]
    })
  const made = Object.fromEntries(shown)
  if (name !== TENANT.name) return made
  const settings = settingsOf(made.settings)
  return {
    ...made,
    settings: { ...settings, ...("webhooks" in settings ? { webhooks: shownWebhooks(webhooksOf(settings)) } : {}) },
  }
}

const plainRead = () => ({ request: new Request("http://blob.invalid/") }) as HamurEvent

async function* blobOf(store: BlobStore, pathname: string): AsyncGenerator<Bytes, void> {
  const { body } = await store.serve(plainRead(), pathname)
  if (body) yield* chunksOf(body)
}

/**
 * A path of an archive made of `text`, which unpacks below its folder on every system: no part is `..`, none holds a separator or a control
 * character, and no folder has the name of the file of another entry.
 */
const safePath = (text: string) =>
  text
    .split("/")
    .map((segment, at, { length }) => {
      if (segment === "" || /^\.+$/.test(segment)) return segment.replaceAll(".", "%2E") || "%"
      const name = segment
        .toWellFormed()
        .replace(
          /[\x00-\x1f\x7f\\:*?"<>|%]/g,
          (char) => `%${char.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase()}`,
        )
      return at < length - 1 ? name.replace(/\.(?=md$)/i, "%2E") : name
    })
    .join("/")

/** The files of the archive: its format, each table as JSON Lines, the bytes of the media library and each entry as Markdown. */
async function* filesOf(context: ExportContext, run: ExportRun): AsyncGenerator<TarFile, void> {
  const { db, store, log } = context
  const { tenant } = run

  async function* linesOf(table: SiteTable): AsyncGenerator<Bytes, void> {
    for (const holder of holdersOf(db, table.name))
      for await (const row of rowsOf({ ...context, db: holder }, tenant, table))
        if (!isOfPlatform(tenant, table, row))
          yield encoder.encode(`${JSON.stringify(shownRow(holder.dialect, table, row))}\n`)
  }

  async function* tableOf(table: SiteTable): AsyncGenerator<TarFile, void> {
    const name = `tables/${table.name}.jsonl`
    const lines = linesOf(table)
    const held: Bytes[] = []
    let size = 0
    let next = await lines.next()
    while (!next.done && size < HELD_MAX) {
      held.push(next.value)
      size += next.value.length
      next = await lines.next()
    }
    if (next.done) {
      yield { name, size, body: held }
      return
    }
    const following = next.value
    async function* all() {
      yield* held
      yield following
      yield* lines
    }
    const pathname = `${exportFile(run)}.${crypto.randomUUID()}.tmp`
    try {
      const stored = await store.put(pathname, streamOf(all()), { contentType: "application/x-ndjson" })
      yield { name, size: stored.size, body: blobOf(store, pathname) }
    } finally {
      await store.delete(pathname)
    }
  }

  async function mediaOf(row: Row): Promise<TarFile | undefined> {
    const key = String(row.key)
    const found = await store.head(key)
    const read = found
      ? await store.serve(plainRead(), key).catch((error: unknown) => {
          if (isHamurError(error) && error.status === 404) return undefined
          throw error
        })
      : undefined
    if (!found || !read) {
      log.warn(
        `cms: the file ${JSON.stringify(row.id)} of site ${JSON.stringify(tenant)} is not in the blob store; its export is made without the bytes`,
      )
      return undefined
    }
    const extension = key.slice(key.lastIndexOf(".") + 1)
    return {
      name: `media/${safePath(String(row.id))}.${extension}`,
      size: found.size,
      body: read.body ? chunksOf(read.body) : [],
    }
  }

  const format = encoder.encode(`${JSON.stringify({ format: ARCHIVE.format, read: context.read })}\n`)
  yield { name: ARCHIVE.file, size: format.length, body: [format] }
  yield* tableOf(TENANT)
  for (const table of SITE_TABLES) if (!table.unexported) yield* tableOf(table)
  for await (const row of rowsOf(context, tenant, MEDIA)) {
    const file = row.status === "ready" ? await mediaOf(row) : undefined
    if (file) yield file
  }
  const leaveOut = createLeaveOut(
    () => db,
    (line) => log.warn(line),
  )
  for await (const row of rowsOf(context, tenant, ENTRIES)) {
    const { collection, id, data, body } = shownRow(db.dialect, ENTRIES, row) as {
      collection: string
      id: string
      data: Record<string, unknown>
      body: MdRoot | null
    }
    const text = await entryPart(leaveOut, { tenant, collection, id }, "the Markdown files of an export", () =>
      encoder.encode(stringifyMarkdown(body ?? EMPTY, { frontmatter: data, unwritten: "text" })),
    )
    if (text) yield { name: `entries/${safePath(`${collection}/${id}`)}.md`, size: text.length, body: [text] }
  }
}

/** Every blob below `prefix`, a page at a time. */
async function* blobsBelow(store: BlobStore, prefix: string) {
  let cursor: string | undefined
  do {
    const page = await store.list({ prefix, ...(cursor === undefined ? {} : { cursor }) })
    yield* page.blobs
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor !== undefined)
}

const folderOf = (tenant: string) => `${tenantBlobPath(tenant, "exports")}/`

/** The archives of `tenant`, the newest first. */
async function archivesOf(store: BlobStore, tenant: string) {
  const folder = folderOf(tenant)
  const archives: Array<{ name: string; size: number; uploadedAt: Date }> = []
  for await (const { pathname, size, uploadedAt } of blobsBelow(store, folder)) {
    const name = pathname.slice(folder.length)
    if (isExportName(name)) archives.push({ name, size, uploadedAt })
  }
  return archives.sort((a, b) => (a.name < b.name ? 1 : -1))
}

/** The `deleted_at` of site `tenant`: `null` while it stands, `undefined` once it is removed. */
async function deletedAtOf(db: Database, tenant: string): Promise<string | null | undefined> {
  if (tenant === BASE_TENANT || listedTenantId(tenant)) return null
  const row = await sharedOf(db).first<{ deleted_at: unknown }>`SELECT deleted_at FROM cms_tenants WHERE id = ${tenant}`
  return row && iso(row.deleted_at)
}

/** Writes the archive `run` names; the bytes of a table in the store go also when the store stops reading before the end. */
async function putArchive(context: ExportContext, run: ExportRun, deletedAt: string | null): Promise<void> {
  const archive = tar(filesOf(context, run), new Date())
  try {
    await context.store.put(exportFile(run), streamOf(archive).pipeThrough(new CompressionStream("gzip")), {
      contentType: "application/gzip",
      ...(deletedAt === null ? {} : { customMetadata: { [DELETED_AT]: deletedAt } }),
    })
  } catch (error) {
    await archive.return().catch(() => {})
    throw error
  }
}

/**
 * Writes the archive `run` names, then deletes every one but the newest and what older runs left; one that is there stays. A queue may
 * give a run again, or late, so the site is asked for before and after: no archive stays behind `cms:purge`, and a run given again
 * deletes the one whose delete failed.
 */
async function writeExport(context: ExportContext, run: ExportRun): Promise<void> {
  const { db, store } = context
  const pathname = exportFile(run)
  const deletedAt = await deletedAtOf(db, run.tenant)
  if (deletedAt === undefined) return store.delete(pathname)
  if (deletedAt !== null && removalBegan(deletedAt)) return
  if (!(await store.head(pathname))) {
    await putArchive(context, run, deletedAt)
    const now = await deletedAtOf(db, run.tenant)
    if (now === undefined || (now !== null && removalBegan(now))) return store.delete(pathname)
  }
  const folder = folderOf(run.tenant)
  const isArchive = (path: string) => isExportName(path.slice(folder.length))
  const paths: string[] = []
  for await (const blob of blobsBelow(store, folder)) paths.push(blob.pathname)
  const newest = paths.reduce((last, path) => (isArchive(path) && path > last ? path : last), pathname)
  const old = paths.filter((path) => path < (isArchive(path) ? newest : pathname))
  for (let at = 0; at < old.length; at += 1000) await store.delete(old.slice(at, at + 1000))
}

const stateOf = (tenant: string) => useStorage("data").getItem<ExportState>(stateKey(tenant))

/** Keeps that a run failed for as long as it would count as being made. */
const markFailed = (run: ExportRun): Promise<void> =>
  useStorage("data").setItem(failedKey(run), true, { ttl: PENDING_MS / 1000 })

const isPending = async (tenant: string, { name, at }: ExportState, now: number): Promise<boolean> =>
  now - Date.parse(at) < PENDING_MS && !(await useStorage("data").hasItem(failedKey({ tenant, name })))

/** The body of `cms:export`; a site whose database `db` cannot give is an export that failed. */
export async function runExport(
  { db, ...context }: Omit<ExportContext, "db"> & { db: Database | (() => Promise<Database>) },
  run: ExportRun,
): Promise<void> {
  try {
    await writeExport({ ...context, db: typeof db === "function" ? await db() : db }, run)
  } catch (error) {
    await markFailed(run)
    throw error
  }
}

/** Asks `cms:export` for an archive of `tenant` and resolves its name. One the queue refuses counts as failed, so the next can be asked for. */
export async function askExport(exports: SiteExports, tenant: string, now: Date = new Date()): Promise<string> {
  const name = exportName(now)
  await useStorage("data").setItem(stateKey(tenant), { name, at: now.toISOString() } satisfies ExportState)
  try {
    await exports.start({ tenant, name })
  } catch (error) {
    await markFailed({ tenant, name })
    throw error
  }
  return name
}

/** `askExport` while no other archive of the site is being made; two asks at once, on any instance, start one run. */
export async function askExportOnce(exports: SiteExports, tenant: string): Promise<string> {
  const asked = await withLock(`cms:export:${part(tenant)}`, async () => {
    const state = await stateOf(tenant)
    if (
      state &&
      (await isPending(tenant, state, Date.now())) &&
      !(await exports.store().head(exportFile({ ...state, tenant })))
    )
      return undefined
    return askExport(exports, tenant)
  })
  if (!asked.ran || asked.value === undefined)
    throw createError({ status: 409, message: "An export of this site is being made; it is listed once it is done" })
  return asked.value
}

/** The archives of `tenant` and what became of the last one asked for. */
export async function exportsOf(exports: SiteExports, tenant: string, api: string): Promise<ListedExports> {
  const state = await stateOf(tenant)
  const archives = await archivesOf(exports.store(), tenant)
  const items = await Promise.all(
    archives.map(async ({ name, size, uploadedAt }) => ({
      name,
      bytes: size,
      createdAt: uploadedAt.toISOString(),
      url: await exportLink(api, { tenant, name }),
    })),
  )
  if (!state || archives.some(({ name }) => name === state.name)) return { items }
  return { items, ...((await isPending(tenant, state, Date.now())) ? { pending: state.name } : { failed: state.name }) }
}

/** The newest archive made of `tenant` since it was deleted at `deletedAt`; one whose rows were read before does not count, whatever its name says. */
export async function exportOfDelete(
  exports: SiteExports,
  tenant: string,
  deletedAt: unknown,
): Promise<string | undefined> {
  const store = exports.store()
  const at = iso(deletedAt)
  for (const { name } of await archivesOf(store, tenant))
    if ((await store.head(exportFile({ tenant, name })))?.customMetadata[DELETED_AT] === at) return name
  return undefined
}

/** Whether the archive of `tenant` since its delete is `made` or `pending`; `missing` when its run failed or ended without it. */
export async function exportSince(
  exports: SiteExports,
  tenant: string,
  deletedAt: unknown,
  now: Date,
): Promise<"made" | "pending" | "missing"> {
  if ((await exportOfDelete(exports, tenant, deletedAt)) !== undefined) return "made"
  const state = await stateOf(tenant)
  const waits =
    state && state.name >= exportName(new Date(timeOf(deletedAt))) && (await isPending(tenant, state, now.getTime()))
  return waits ? "pending" : "missing"
}

/** Drops what is kept of the last ask of `tenant`. */
export const forgetExports = (tenant: string): Promise<void> => useStorage("data").removeItem(stateKey(tenant))
