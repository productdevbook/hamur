import type { BlobStore } from "@hamur/blob"
import type { Database } from "@hamur/db"
import { stringifyMarkdown, type MdRoot } from "hamur/markdown"
import { isHamurError, signURL, useStorage, type HamurEvent } from "hamur/server"
import { BASE_TENANT, listedTenantId } from "hamur/server/internal"
import { removalBegan } from "./grace.ts"
import { tenantBlobPath } from "./keys.ts"
import { createLeaveOut, entryPart } from "./left-out.ts"
import { iso, readJson, statement, type Bind } from "./publish.ts"
import { COUNTS, ENTRIES, keyOf, MEDIA, SITE_TABLES, type SiteTable } from "./site-tables.ts"
import { chunksOf, streamOf, tar, type TarFile } from "./tar.ts"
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
  failed?: true
}

type Row = Record<string, unknown>
type Bytes = Uint8Array<ArrayBuffer>

const LIFETIME = 86_400
/** How long an archive that was asked for counts as being made. */
const PENDING_MS = 3_600_000
/** The bytes of one table held in memory; a larger one is written to the store first, since a tar names a size before the bytes. */
const HELD_MAX = 4 * 1024 * 1024
const NAME = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z\.tar\.gz$/
const EMPTY: MdRoot = ["root", {}]
const TENANT: SiteTable = { name: "cms_tenants", key: [], json: ["settings"] }

const encoder = new TextEncoder()
const part = (value: string) => encodeURIComponent(value)
const stateKey = (tenant: string) => `cms:export:${part(tenant)}`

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

async function* rowsOf({ db, signal }: ExportContext, tenant: string, table: SiteTable): AsyncGenerator<Row, void> {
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

/** A path of an archive made of `text`, which unpacks below its folder on every system: no part is `..` and none holds a separator or a control character. */
const safePath = (text: string) =>
  text
    .split("/")
    .map((segment) =>
      segment === "" || /^\.+$/.test(segment)
        ? segment.replaceAll(".", "%2E") || "%"
        : segment
            .toWellFormed()
            .replace(
              /[\x00-\x1f\x7f\\:*?"<>|%]/g,
              (char) => `%${char.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase()}`,
            ),
    )
    .join("/")

/** The files of the archive: each table as JSON Lines, the bytes of the media library and each entry as Markdown. */
async function* filesOf(context: ExportContext, run: ExportRun): AsyncGenerator<TarFile, void> {
  const { db, store, log } = context
  const { tenant } = run

  async function* linesOf(table: SiteTable): AsyncGenerator<Bytes, void> {
    for await (const row of rowsOf(context, tenant, table))
      yield encoder.encode(`${JSON.stringify(shownRow(db.dialect, table, row))}\n`)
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

  yield* tableOf(TENANT)
  for (const table of SITE_TABLES) yield* tableOf(table)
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

/** Whether site `tenant` may have an archive: one that was removed, or whose removal began, has none. */
async function isKept(db: Database, tenant: string): Promise<boolean> {
  if (tenant === BASE_TENANT || listedTenantId(tenant)) return true
  const row = await db.first<{ deleted_at: unknown }>`SELECT deleted_at FROM cms_tenants WHERE id = ${tenant}`
  return Boolean(row) && (row!.deleted_at === null || !removalBegan(row!.deleted_at))
}

/**
 * Writes the archive `run` names, then deletes the older ones of the site and what their runs left; one that is there stays. A queue may
 * give a run again, or late, so the site is asked for before and after: `cms:purge` deletes no archive written behind it.
 */
async function writeExport(context: ExportContext, run: ExportRun): Promise<void> {
  const { db, store } = context
  if (!(await isKept(db, run.tenant))) return
  const pathname = exportFile(run)
  if (!(await store.head(pathname))) {
    const archive = streamOf(tar(filesOf(context, run), new Date()))
    await store.put(pathname, archive.pipeThrough(new CompressionStream("gzip")), { contentType: "application/gzip" })
    if (!(await isKept(db, run.tenant))) return store.delete(pathname)
  }
  const old: string[] = []
  for await (const blob of blobsBelow(store, folderOf(run.tenant)))
    if (blob.pathname < pathname) old.push(blob.pathname)
  for (let at = 0; at < old.length; at += 1000) await store.delete(old.slice(at, at + 1000))
}

const stateOf = (tenant: string) => useStorage("data").getItem<ExportState>(stateKey(tenant))

/** Marks the archive `run` names as failed, unless another was asked for since. */
async function markFailed({ tenant, name }: ExportRun): Promise<void> {
  const state = await stateOf(tenant)
  if (state?.name === name) await useStorage("data").setItem(stateKey(tenant), { ...state, failed: true })
}

/** The body of `cms:export`. */
export async function runExport(context: ExportContext, run: ExportRun): Promise<void> {
  try {
    await writeExport(context, run)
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
  const waits = !state.failed && Date.now() - Date.parse(state.at) < PENDING_MS
  return { items, ...(waits ? { pending: state.name } : { failed: state.name }) }
}

/** Whether the archive of `tenant` asked for at `since` or later is `made` or `pending`; `missing` when its run failed or ended without it. */
export async function exportSince(
  exports: SiteExports,
  tenant: string,
  since: Date,
  now: Date,
): Promise<"made" | "pending" | "missing"> {
  const least = exportName(since)
  const [newest] = await archivesOf(exports.store(), tenant)
  if (newest && newest.name >= least) return "made"
  const state = await stateOf(tenant)
  const waits = state && !state.failed && state.name >= least && now.getTime() - Date.parse(state.at) < PENDING_MS
  return waits ? "pending" : "missing"
}

/** Drops what is kept of the last ask of `tenant`. */
export const forgetExports = (tenant: string): Promise<void> => useStorage("data").removeItem(stateKey(tenant))
