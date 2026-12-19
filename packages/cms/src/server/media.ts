import type { BlobStore } from "@hamur/blob"
import type { Database } from "@hamur/db"
import { createError, revalidateTag, useLogger, type HamurEvent, type SqlFragment } from "hamur/server"
import { fromBase64Url, readImageMeta, toBase64Url } from "hamur/server/internal"
import { entryTags } from "./cache-tags.ts"
import { tenantBlobPath } from "./keys.ts"
import { extensionOf, isAnimated, sniffMedia, takesType } from "./media-type.ts"
import type { MediaFile, MediaUrls } from "./media-url.ts"
import { bindAs, iso, statement, type Bind, type Dialect } from "./publish.ts"
import { settingsOf } from "./tenants.ts"

/** What an upload URL is signed for. */
export interface StagedUpload {
  tenant: string
  id: string
  /** The blob path of the row, which the upload is written to. */
  key: string
  type: string
  bytes: number
}

/** The media library of one site, and who writes to it. */
export interface MediaSite {
  db: Database
  tenant: string
  user?: string | null
  now?: Date
  store: BlobStore
  /** `mediaBytes` of each plan of `cms.plans` that has one. */
  plans: Readonly<Record<string, number>>
  urls: MediaUrls
  uploadURL(upload: StagedUpload): Promise<string>
}

/** What a write of one row needs of its site. */
type Writing = Pick<MediaSite, "db" | "tenant" | "user" | "now" | "store">

/** A file of the library as the admin's API answers it. */
export interface AdminMedia {
  id: string
  name: string
  /** `""` for the top, else `a/b`. */
  folder: string
  type: string
  bytes: number
  width: number | null
  height: number | null
  alt: string | null
  /** The point of a picture a crop keeps, each from 0 to 1. */
  focal: { x: number; y: number } | null
  version: number
  url: string
  /** A small picture of it, for a list. */
  thumb: string
  /** How many entries name it. */
  uses: number
  trashed: boolean
  createdAt: string
}

interface Row {
  id: string
  key: string
  name: string
  folder: string
  type: string
  bytes: number | string
  reserved_bytes: number | string
  width: number | null
  height: number | null
  alt: string | null
  focal_x: number | null
  focal_y: number | null
  version: number | string
  status: "uploading" | "ready"
  trashed_at: unknown
  created_at: unknown
  uses?: number | string
}

export const MEDIA_PAGE = 50
/** How many bytes of a file its type and size are read from. */
const HEAD_BYTES = 1_048_576
/** An upload no `complete` followed within this time is dropped. */
export const UPLOAD_LIFETIME = 86_400_000
const TEXT_MAX = 255
const ALT_MAX = 2000
const NAME_TRIES = 5

const bad = (message: string) => createError({ status: 400, message })
const shown = (value: unknown) => JSON.stringify(value) ?? String(value)

/** `12.0 MB`, in decimal units. */
export function shownBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`
  return bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${(bytes / 1e3).toFixed(1)} kB`
}

const noFile = (id: string) =>
  createError({ status: 404, message: `no file ${shown(id)} in the media library of this site` })

const notTaken = (type: string) =>
  createError({ status: 415, message: `${type} files are not accepted; add the type in settings` })

const overPlan = (limit: number) =>
  createError({
    status: 413,
    message: `This site's plan allows ${shownBytes(limit)} of media. Delete some or change the plan.`,
  })

const overReserved = (bytes: number, reserved: number) =>
  createError({
    status: 413,
    message: `This file is ${shownBytes(bytes)}, more than the ${shownBytes(reserved)} announced; it was not kept.`,
  })

const column = (dialect: Dialect) => (dialect === "mysql" ? "`key`" : '"key"')

const COLUMNS = (dialect: Dialect) =>
  `m.id, m.${column(dialect)} AS ${column(dialect)}, m.name, m.folder, m.type, m.bytes, m.reserved_bytes, m.width, m.height, m.alt, m.focal_x, m.focal_y, m.version, m.status, m.trashed_at, m.created_at`

const USES = "(SELECT COUNT(*) FROM cms_media_usage u WHERE u.tenant_id = m.tenant_id AND u.media_id = m.id) AS uses"

const isTrashed = (row: Row) => row.trashed_at !== null && row.trashed_at !== undefined

const fileOf = (row: Row): MediaFile => ({
  id: row.id,
  type: row.type,
  bytes: Number(row.bytes),
  width: row.width === null ? null : Number(row.width),
  height: row.height === null ? null : Number(row.height),
  version: Number(row.version),
})

function adminMedia({ tenant, urls }: Pick<MediaSite, "tenant" | "urls">, row: Row): AdminMedia {
  const file = fileOf(row)
  return {
    ...file,
    name: row.name,
    folder: row.folder,
    alt: row.alt,
    focal: row.focal_x === null || row.focal_y === null ? null : { x: Number(row.focal_x), y: Number(row.focal_y) },
    url: urls.url(tenant, file),
    thumb: urls.thumb(tenant, file),
    uses: Number(row.uses ?? 0),
    trashed: isTrashed(row),
    createdAt: iso(row.created_at)!,
  }
}

const rowAt = (db: Database, tenant: string, id: string): Promise<Row | undefined> =>
  db.first<Row>`${statement(
    (bind, dialect) =>
      `SELECT ${COLUMNS(dialect)}, ${USES} FROM cms_media m WHERE m.tenant_id = ${bind(tenant)} AND m.id = ${bind(id)}`,
  )}`

/** The stored file a visitor of `tenant` may read: complete and not in the trash. */
export async function servedMedia(
  db: Database,
  tenant: string,
  id: string,
): Promise<(MediaFile & { key: string; name: string }) | undefined> {
  const row = await rowAt(db, tenant, id)
  return row && row.status === "ready" && !isTrashed(row) ? { ...fileOf(row), key: row.key, name: row.name } : undefined
}

/** The row of an upload not completed yet, as its URL was signed. */
export async function stagedUpload(db: Database, tenant: string, id: string): Promise<StagedUpload | undefined> {
  const row = await rowAt(db, tenant, id)
  return row?.status === "uploading"
    ? { tenant, id, key: row.key, type: row.type, bytes: Number(row.reserved_bytes) }
    : undefined
}

/** What the site of `tenant` may hold, `undefined` without a limit, and the types its settings add. */
async function rulesOf({ db, tenant, plans }: MediaSite): Promise<{ limit: number | undefined; types: string[] }> {
  const row = await db.first<{
    plan: string
    settings: unknown
  }>`SELECT plan, settings FROM cms_tenants WHERE id = ${tenant}`
  const listed = row ? settingsOf(row.settings).mediaTypes : undefined
  return {
    limit: row && Object.hasOwn(plans, row.plan) ? plans[row.plan] : undefined,
    types: Array.isArray(listed)
      ? listed.filter((type) => typeof type === "string").map((type) => type.toLowerCase())
      : [],
  }
}

const METRIC = "'media_bytes'"

/** The site's counter row, locked until the batch ends, so every media write of one site runs after the other. */
const lockUsage = (tenant: string) =>
  statement(
    (bind, dialect) =>
      `INSERT INTO cms_usage (tenant_id, metric, value) VALUES (${bind(tenant)}, ${METRIC}, 0) ${dialect === "mysql" ? "ON DUPLICATE KEY UPDATE value = cms_usage.value" : "ON CONFLICT (tenant_id, metric) DO UPDATE SET value = cms_usage.value"}`,
  )

/** The counter from the rows themselves, so a reservation is given back exactly when its row stops holding it. */
const countUsage = (tenant: string) =>
  statement(
    (bind) =>
      `UPDATE cms_usage SET value = (SELECT COALESCE(SUM(bytes + reserved_bytes), 0) FROM cms_media WHERE tenant_id = ${bind(tenant)}) WHERE tenant_id = ${bind(tenant)} AND metric = ${METRIC}`,
  )

const held = (bind: Bind, tenant: string) =>
  `(SELECT value FROM cms_usage WHERE tenant_id = ${bind(tenant)} AND metric = ${METRIC})`

interface MediaWrite {
  action: string
  /** What the write requires of the row beside its tenant and id. */
  where(bind: Bind, dialect: Dialect): string
  run(bind: Bind, dialect: Dialect): string
}

/**
 * One write of the row `id` as one `db.batch`: the counter's lock, the audit row of what the write is about to change, the write, then
 * the count. `false` when no row met `where`, and then nothing was written.
 */
async function writeRow(site: Writing, id: string, write: MediaWrite, also: SqlFragment[] = []): Promise<boolean> {
  const { db, tenant } = site
  const guard = (bind: Bind, dialect: Dialect) =>
    `tenant_id = ${bind(tenant)} AND id = ${bind(id)} AND ${write.where(bind, dialect)}`
  const audit = statement((bind, dialect) => {
    const text = (value: string | null) => bindAs(bind, dialect, value, "text")
    return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, entry_id, version) SELECT tenant_id, ${text(crypto.randomUUID())}, ${bindAs(bind, dialect, site.now ?? new Date(), "timestamptz")}, ${text(site.user ?? null)}, ${text(write.action)}, id, version FROM cms_media WHERE ${guard(bind, dialect)}`
  })
  const change = statement((bind, dialect) => `${write.run(bind, dialect)} WHERE ${guard(bind, dialect)}`)
  const [, written] = await db.batch([
    db.run`${lockUsage(tenant)}`,
    db.run`${audit}`,
    db.run`${change}`,
    ...also.map((fragment) => db.run`${fragment}`),
    db.run`${countUsage(tenant)}`,
  ])
  return written.changes > 0
}

const CONTROL = /[\x00-\x1f\x7f]/

function nameOf(value: unknown): string {
  const name = typeof value === "string" ? value.trim() : ""
  if (name === "" || name.length > TEXT_MAX || CONTROL.test(name) || /[\\/]/.test(name) || !name.isWellFormed())
    throw bad(`name must be a file name of 1 to ${TEXT_MAX} characters, without "/" (got ${shown(value)})`)
  return name
}

function folderOf(value: unknown): string {
  if (value === undefined || value === "") return ""
  const valid =
    typeof value === "string" &&
    value.length <= TEXT_MAX &&
    value.isWellFormed() &&
    !CONTROL.test(value) &&
    value.split("/").every((part) => part.trim() === part && part !== "" && part !== "." && part !== "..")
  if (!valid) throw bad(`folder must be "" or names with "/" between them, such as "blog/2026" (got ${shown(value)})`)
  return value as string
}

/** `photo.jpg` as `photo-2.jpg`, within the column. */
function numbered(name: string, n: number): string {
  if (n < 2) return name
  const dot = name.lastIndexOf(".")
  const at = dot > 0 ? dot : name.length
  const end = `-${n}${name.slice(at)}`
  return `${name.slice(0, Math.max(0, Math.min(at, TEXT_MAX - end.length)))}${end}`
}

/** `%`, `_` and `!` written literally, for `LIKE … ESCAPE '!'`. */
const literal = (text: string) => text.replace(/[!%_]/g, (char) => `!${char}`)

/** `name`, numbered when another file of the folder, one in the trash too, has it. */
async function freeName({ db, tenant }: MediaSite, folder: string, name: string, self = ""): Promise<string> {
  const dot = name.lastIndexOf(".")
  const stem = name.slice(0, Math.min(dot > 0 ? dot : name.length, TEXT_MAX - 20))
  const rows = await db.sql<{ name: string }>`${statement(
    (bind) =>
      `SELECT name FROM cms_media WHERE tenant_id = ${bind(tenant)} AND folder = ${bind(folder)} AND id <> ${bind(self)} AND name LIKE ${bind(`${literal(stem)}%`)} ESCAPE '!'`,
  )}`
  const taken = new Set(rows.map((row) => row.name))
  let n = 1
  while (taken.has(numbered(name, n))) n++
  return numbered(name, n)
}

const MEDIA_TYPE = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/

/**
 * An upload of `{ name, type, bytes, folder? }`: its row with `bytes` reserved against the plan, and the URL its bytes are sent to with
 * one `PUT` of exactly that type and size. The id and the blob path are the server's own; a taken name gets a number.
 */
export async function reserveUpload(
  site: MediaSite,
  body: Record<string, unknown>,
): Promise<{ id: string; uploadURL: string }> {
  const { db, tenant } = site
  const other = Object.keys(body).find((key) => !["name", "type", "bytes", "folder"].includes(key))
  if (other !== undefined) throw bad(`an upload has no key ${shown(other)}; it takes name, type, bytes and folder`)
  const name = nameOf(body.name)
  const folder = folderOf(body.folder)
  const type = typeof body.type === "string" ? body.type.toLowerCase() : ""
  if (type.length > 127 || !MEDIA_TYPE.test(type))
    throw bad(`type must be a media type such as "image/png" (got ${shown(body.type)})`)
  const { bytes } = body
  if (typeof bytes !== "number" || !Number.isSafeInteger(bytes) || bytes < 1)
    throw bad(`bytes must be the size of the file, an integer from 1 (got ${shown(bytes)})`)
  const { limit, types } = await rulesOf(site)
  if (!takesType(type, types)) throw notTaken(type)
  if (limit !== undefined && bytes > limit) throw overPlan(limit)
  const id = crypto.randomUUID()
  const key = tenantBlobPath(tenant, "media", id)
  for (let attempt = 1; ; attempt++) {
    const free = await freeName(site, folder, name)
    const insert = statement((bind, dialect) => {
      const text = (value: string) => bindAs(bind, dialect, value, "text")
      const values = [
        ...[tenant, id, key, free, folder, type].map(text),
        "0",
        dialect === "postgres" ? `CAST(${bind(bytes)} AS bigint)` : bind(bytes),
        "'uploading'",
        bindAs(bind, dialect, site.now ?? new Date(), "timestamptz"),
      ]
      const from = `FROM cms_usage WHERE tenant_id = ${bind(tenant)} AND metric = ${METRIC}`
      const room = limit === undefined ? "" : ` AND value + ${bind(bytes)} <= ${bind(limit)}`
      const conflict =
        dialect === "mysql" ? "ON DUPLICATE KEY UPDATE cms_media.id = cms_media.id" : "ON CONFLICT DO NOTHING"
      return `INSERT INTO cms_media (tenant_id, id, ${column(dialect)}, name, folder, type, bytes, reserved_bytes, status, created_at) SELECT ${values.join(", ")} ${from}${room} ${conflict}`
    })
    const [, , written] = await db.batch([
      db.run`${lockUsage(tenant)}`,
      db.run`${countUsage(tenant)}`,
      db.run`${insert}`,
      db.run`${countUsage(tenant)}`,
    ])
    if (written.changes > 0) break
    const taken =
      await db.first`SELECT id FROM cms_media WHERE tenant_id = ${tenant} AND folder = ${folder} AND name = ${free}`
    if (!taken && limit !== undefined) throw overPlan(limit)
    if (attempt === NAME_TRIES) throw createError({ status: 409, message: `${name} was just added; try again` })
  }
  return { id, uploadURL: await site.uploadURL({ tenant, id, key, type, bytes }) }
}

/** Deletes the blobs `keys` of the file `id`, all it has without them, once its row is gone; one that cannot be deleted is logged, since no row names it. */
async function dropBlobs(
  { store, tenant }: Pick<MediaSite, "store" | "tenant">,
  id: string,
  keys?: string[],
): Promise<void> {
  try {
    const stored = keys ?? (await store.list({ prefix: tenantBlobPath(tenant, "media", id) })).blobs
    await store.delete(stored.map((blob) => (typeof blob === "string" ? blob : blob.pathname)))
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(error, `cms: the stored bytes of media file ${id} of ${tenant} could not be deleted`)
  }
}

/** Takes an upload away, its reservation with it, unless another request completed it meanwhile. */
async function discard(site: Writing, id: string): Promise<void> {
  const gone = await writeRow(site, id, {
    action: "media:refuse",
    where: () => "status = 'uploading'",
    run: () => "DELETE FROM cms_media",
  })
  if (gone) await dropBlobs(site, id)
}

/** An upload whose bytes were read: where they are kept, and what they are. */
interface Judged {
  key: string
  type: string
  bytes: number
  width: number | null
  height: number | null
}

const PICTURES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/svg+xml": "svg",
}

/** The size of a picture from its first bytes; none for another file, and none for a PNG or WebP that moves, which is served as it is. */
function sizeOf(head: Uint8Array, type: string): { width: number; height: number } | undefined {
  const extension = PICTURES[type]
  if (extension === undefined || isAnimated(head, type)) return undefined
  try {
    const { width, height } = readImageMeta(head, extension)
    return width > 0 && height > 0 ? { width: Math.round(width), height: Math.round(height) } : undefined
  } catch {
    return undefined
  }
}

/** A read of a blob with none of a request's own headers, whose range or ETag would change it. */
const plainRead = () => ({ request: new Request("http://blob.invalid/") }) as HamurEvent

/**
 * Reads what was uploaded to the path of `row`, once, into a new path of the file `id` that no upload URL names, so the bytes served are the bytes
 * judged here: at most those reserved, and of a type the site takes by what they are. Anything else is deleted with its row.
 */
async function judge(site: MediaSite, id: string, row: Row, types: readonly string[]): Promise<Judged> {
  const { store, tenant } = site
  const reserved = Number(row.reserved_bytes)
  const staged = await store.head(row.key)
  if (!staged) throw createError({ status: 409, message: `${row.name} has not been uploaded yet` })
  const refuse = async (error: Error): Promise<never> => {
    await discard(site, row.id)
    throw error
  }
  if (staged.size > reserved) return refuse(overReserved(staged.size, reserved))
  const { body } = await store.serve(plainRead(), row.key)
  const reader = (body ?? new Blob([]).stream()).getReader() as ReadableStreamDefaultReader<Uint8Array>
  const first: Uint8Array[] = []
  let bytes = 0
  let ended = false
  while (bytes < HEAD_BYTES && !ended) {
    const { done, value } = await reader.read()
    ended = done
    if (value) {
      first.push(value)
      bytes += value.length
    }
  }
  const head = new Uint8Array(await new Blob(first as BlobPart[]).arrayBuffer())
  const sniffed = sniffMedia(head, row.type)
  const type = sniffed ?? row.type
  if (sniffed === undefined ? !types.includes(type) : !takesType(type, types)) {
    await reader.cancel()
    return refuse(
      sniffed === undefined
        ? createError({ status: 415, message: `The content of ${row.name} is not ${type}; it was not kept.` })
        : notTaken(type),
    )
  }
  const rest = new ReadableStream<Uint8Array>({
    start(controller) {
      if (head.length) controller.enqueue(head)
      if (ended) controller.close()
    },
    async pull(controller) {
      const { done, value } = await reader.read()
      if (done) return controller.close()
      bytes += value.length
      if (bytes > reserved) {
        await reader.cancel()
        return controller.error(overReserved(bytes, reserved))
      }
      controller.enqueue(value)
    },
    cancel: (reason) => reader.cancel(reason),
  })
  const key = tenantBlobPath(tenant, "media", `${id}.${crypto.randomUUID()}.${extensionOf(type)}`)
  try {
    await store.put(key, rest, { contentType: type })
  } catch (error) {
    if (bytes > reserved) return refuse(overReserved(bytes, reserved))
    throw error
  }
  const size = sizeOf(head, type)
  return { key, type, bytes, width: size?.width ?? null, height: size?.height ?? null }
}

const kept = (bind: Bind, dialect: Dialect, judged: Judged) =>
  `${column(dialect)} = ${bind(judged.key)}, type = ${bind(judged.type)}, bytes = ${bind(judged.bytes)}, reserved_bytes = 0, width = ${bind(judged.width)}, height = ${bind(judged.height)}`

/** An upload of the site that waits for its `complete`. */
async function uploadAt({ db, tenant }: MediaSite, id: string): Promise<Row> {
  const row = await rowAt(db, tenant, id)
  if (!row) throw noFile(id)
  if (row.status !== "uploading") throw createError({ status: 409, message: `${row.name} was uploaded already` })
  return row
}

/** Ends an upload: the bytes judged, then the row `ready` with what they are, under the plan as it is now. */
export async function completeUpload(site: MediaSite, id: string): Promise<AdminMedia> {
  const { db, tenant, store } = site
  const row = await uploadAt(site, id)
  const { limit, types } = await rulesOf(site)
  const judged = await judge(site, id, row, types)
  const done = await writeRow(site, id, {
    action: "media:upload",
    where: (bind) =>
      `status = 'uploading' AND reserved_bytes >= ${bind(judged.bytes)}${limit === undefined ? "" : ` AND ${held(bind, tenant)} - reserved_bytes + ${bind(judged.bytes)} <= ${bind(limit)}`}`,
    run: (bind, dialect) => `UPDATE cms_media SET ${kept(bind, dialect, judged)}, status = 'ready'`,
  })
  if (!done) {
    await store.delete(judged.key)
    await uploadAt(site, id)
    await discard(site, id)
    throw overPlan(limit ?? 0)
  }
  await dropBlobs(site, id, [row.key])
  return readMedia(site, id)
}

/**
 * Puts the bytes of the upload `upload` in place of the file `id` that is at `version`: the file keeps its id, name and places, and its
 * next version gives it a new URL. The upload's row ends with it; a file that changed meanwhile is the 409, and the upload stays.
 */
export async function replaceMedia(
  site: MediaSite,
  id: string,
  { upload, version }: { upload: string; version: number },
): Promise<AdminMedia> {
  const { db, tenant, store } = site
  const before = await liveRow(site, id)
  if (Number(before.version) !== version) throw changedFile(before.name, version, Number(before.version))
  const row = await uploadAt(site, upload)
  const { limit, types } = await rulesOf(site)
  const judged = await judge(site, id, row, types)
  // MySQL refuses a subquery on the table a write changes, but not one it has to store first, as an aggregate is.
  const waiting = (bind: Bind) =>
    `(SELECT w.held FROM (SELECT SUM(reserved_bytes) AS held FROM cms_media WHERE tenant_id = ${bind(tenant)} AND id = ${bind(upload)} AND status = 'uploading') w)`
  const room = (bind: Bind) => `${held(bind, tenant)} - ${waiting(bind)} - bytes + ${bind(judged.bytes)}`
  const ended = statement(
    (bind, dialect) =>
      `DELETE FROM cms_media WHERE tenant_id = ${bind(tenant)} AND id = ${bind(upload)} AND status = 'uploading' AND (SELECT w.made FROM (SELECT COUNT(*) AS made FROM cms_media WHERE tenant_id = ${bind(tenant)} AND id = ${bind(id)} AND ${column(dialect)} = ${bind(judged.key)}) w) = 1`,
  )
  const done = await writeRow(
    site,
    id,
    {
      action: "media:replace",
      where: (bind) =>
        `status = 'ready' AND trashed_at IS NULL AND version = ${bind(version)} AND ${limit === undefined ? `${waiting(bind)} IS NOT NULL` : `${room(bind)} <= ${bind(limit)}`}`,
      run: (bind, dialect) => `UPDATE cms_media SET ${kept(bind, dialect, judged)}, version = version + 1`,
    },
    [ended],
  )
  if (!done) {
    await store.delete(judged.key)
    await uploadAt(site, upload)
    const now = await liveRow(site, id)
    if (Number(now.version) !== version) throw changedFile(now.name, version, Number(now.version))
    throw overPlan(limit ?? 0)
  }
  await dropBlobs(site, id, [row.key, before.key])
  await refreshUses(db, tenant, id)
  return readMedia(site, id)
}

const changedFile = (name: string, from: number, now: number) =>
  createError({
    status: 409,
    message: `${name} changed since you opened it (version ${from}, now ${now}). Reload to see the changes.`,
  })

const inTrash = (name: string) => createError({ status: 409, message: `${name} is in the trash; restore it first` })

async function storedRow({ db, tenant }: MediaSite, id: string): Promise<Row> {
  const row = await rowAt(db, tenant, id)
  if (row?.status !== "ready") throw noFile(id)
  return row
}

async function liveRow(site: MediaSite, id: string): Promise<Row> {
  const row = await storedRow(site, id)
  if (isTrashed(row)) throw inTrash(row.name)
  return row
}

/** One file of the library, in the trash or not. */
export const readMedia = async (site: MediaSite, id: string): Promise<AdminMedia> =>
  adminMedia(site, await storedRow(site, id))

const numberIn = (value: unknown) => typeof value === "number" && value >= 0 && value <= 1

/** Changes the name, the folder, the alternative text and the focal point of a file; its URL stays. */
export async function editMedia(site: MediaSite, id: string, body: Record<string, unknown>): Promise<AdminMedia> {
  const other = Object.keys(body).find((key) => !["name", "folder", "alt", "focal"].includes(key))
  if (other !== undefined)
    throw bad(`a file has no key ${shown(other)} to change; it takes name, folder, alt and focal`)
  const row = await liveRow(site, id)
  const name = body.name === undefined ? row.name : nameOf(body.name)
  const folder = body.folder === undefined ? row.folder : folderOf(body.folder)
  const alt = body.alt === undefined ? row.alt : body.alt
  if (alt !== null && (typeof alt !== "string" || alt.length > ALT_MAX))
    throw bad(`alt must be null or a text of at most ${ALT_MAX} characters`)
  const focal =
    body.focal === undefined
      ? { x: row.focal_x, y: row.focal_y }
      : ((body.focal ?? { x: null, y: null }) as { x?: unknown; y?: unknown })
  if (body.focal !== undefined && body.focal !== null && !(numberIn(focal.x) && numberIn(focal.y)))
    throw bad(`focal must be null or { x, y }, each from 0 to 1 (got ${shown(body.focal)})`)
  const taken = async () =>
    (name !== row.name || folder !== row.folder) && (await freeName(site, folder, name, id)) !== name
      ? createError({
          status: 409,
          message: `${folder === "" ? "" : `${folder}/`}${name} is the name of another file, perhaps one in the trash`,
        })
      : undefined
  const refusal = await taken()
  if (refusal) throw refusal
  const done = await writeRow(site, id, {
    action: "media:update",
    where: () => "status = 'ready' AND trashed_at IS NULL",
    run: (bind) =>
      `UPDATE cms_media SET name = ${bind(name)}, folder = ${bind(folder)}, alt = ${bind(alt)}, focal_x = ${bind(focal.x as number | null)}, focal_y = ${bind(focal.y as number | null)}`,
  }).catch(async (error: unknown) => {
    throw (await taken()) ?? error
  })
  if (!done) await liveRow(site, id)
  await refreshUses(site.db, site.tenant, id)
  return readMedia(site, id)
}

/** An entry that names a file. */
export interface MediaUse {
  collection: string
  id: string
}

/** The entries that name a file, `MEDIA_PAGE` at most, those in the trash too. */
export const mediaUses = async ({ db, tenant }: Pick<MediaSite, "db" | "tenant">, id: string): Promise<MediaUse[]> =>
  db.sql<MediaUse>`${statement(
    (bind) =>
      `SELECT collection, entry_id AS id FROM cms_media_usage WHERE tenant_id = ${bind(tenant)} AND media_id = ${bind(id)} ORDER BY collection, entry_id LIMIT ${MEDIA_PAGE}`,
  )}`

/** Drops the cached pages that read an entry naming the file. The write is committed: a storage that does not answer is logged. */
async function refreshUses(db: Database, tenant: string, id: string): Promise<void> {
  const uses =
    await db.sql<MediaUse>`SELECT collection, entry_id AS id FROM cms_media_usage WHERE tenant_id = ${tenant} AND media_id = ${id}`
  const tags = [...new Set(uses.flatMap((use) => entryTags(tenant, use.collection, use.id)))]
  if (!tags.length) return
  try {
    await revalidateTag(tags, { mode: "expire" })
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(
        error,
        `cms: media file ${id} of ${tenant} was changed, but the pages that show it were not dropped from the cache`,
      )
  }
}

/** The 409 of a file that entries name, until the request says `confirm`. */
function confirmed(row: Row, confirm: boolean, what: string): void {
  const uses = Number(row.uses)
  if (!confirm && uses > 0)
    throw createError({
      status: 409,
      message: `${row.name} is used by ${uses === 1 ? "1 entry" : `${uses} entries`}; send confirm: true to ${what}`,
    })
}

/** A file to the trash: its URLs answer 404 at once. */
export async function trashMedia(site: MediaSite, id: string, confirm: boolean): Promise<AdminMedia> {
  confirmed(await liveRow(site, id), confirm, "move it to the trash")
  const done = await writeRow(site, id, {
    action: "media:trash",
    where: () => "status = 'ready' AND trashed_at IS NULL",
    run: (bind) => `UPDATE cms_media SET trashed_at = ${bind(site.now ?? new Date())}`,
  })
  if (!done) await liveRow(site, id)
  await refreshUses(site.db, site.tenant, id)
  return readMedia(site, id)
}

const notInTrash = (name: string) => createError({ status: 409, message: `${name} is not in the trash` })

/** A file out of the trash. */
export async function restoreMedia(site: MediaSite, id: string): Promise<AdminMedia> {
  const row = await storedRow(site, id)
  const done = await writeRow(site, id, {
    action: "media:restore",
    where: () => "status = 'ready' AND trashed_at IS NOT NULL",
    run: () => "UPDATE cms_media SET trashed_at = NULL",
  })
  if (!done) throw notInTrash(row.name)
  await refreshUses(site.db, site.tenant, id)
  return readMedia(site, id)
}

/** Deletes a file from the trash: its row and its usage in one batch, then its bytes. */
export async function deleteMedia(site: MediaSite, id: string, confirm: boolean): Promise<void> {
  const { tenant } = site
  const row = await storedRow(site, id)
  if (!isTrashed(row)) throw notInTrash(row.name)
  confirmed(row, confirm, "delete it")
  const unused = statement(
    (bind) =>
      `DELETE FROM cms_media_usage WHERE tenant_id = ${bind(tenant)} AND media_id = ${bind(id)} AND NOT EXISTS (SELECT 1 FROM cms_media WHERE tenant_id = ${bind(tenant)} AND id = ${bind(id)})`,
  )
  const done = await writeRow(
    site,
    id,
    {
      action: "media:delete",
      where: () => "status = 'ready' AND trashed_at IS NOT NULL",
      run: () => "DELETE FROM cms_media",
    },
    [unused],
  )
  if (!done) throw notInTrash(row.name)
  await dropBlobs(site, id)
}

/** The filters of `GET media`. */
export interface MediaQuery {
  /** Part of a name, in any case. */
  text?: string
  /** One folder, `""` the top; every folder when left out. */
  folder?: string
  /** `image`, `video` or `audio`. */
  kind?: string
  trash: boolean
  cursor?: { at: Date; id: string }
}

const KINDS = ["image", "video", "audio"]

function cursorOf(text: string): { at: Date; id: string } {
  const bytes = fromBase64Url(text)
  try {
    const [at, id] = JSON.parse(new TextDecoder().decode(bytes)) as [unknown, unknown]
    const date = new Date(at as string)
    if (typeof at === "string" && typeof id === "string" && !Number.isNaN(date.getTime())) return { at: date, id }
  } catch {}
  throw bad("cursor must be a cursor this API returned")
}

export function mediaQuery(params: URLSearchParams): MediaQuery {
  const text = params.get("text")?.trim()
  const folder = params.get("folder")
  const kind = params.get("kind")
  if (kind && !KINDS.includes(kind)) throw bad(`kind must be ${KINDS.map(shown).join(", ")} (got ${shown(kind)})`)
  const cursor = params.get("cursor")
  return {
    trash: params.get("trash") === "true",
    ...(text ? { text } : {}),
    ...(folder === null ? {} : { folder }),
    ...(kind ? { kind } : {}),
    ...(cursor ? { cursor: cursorOf(cursor) } : {}),
  }
}

/** One page of the library, the newest file first, and the cursor of the next. */
export async function listMedia(
  site: Pick<MediaSite, "db" | "tenant" | "urls">,
  query: MediaQuery,
): Promise<{ items: AdminMedia[]; nextCursor: string | null }> {
  const { db, tenant } = site
  const rows = await db.sql<Row>`${statement((bind, dialect) => {
    const where = [
      `m.tenant_id = ${bind(tenant)}`,
      "m.status = 'ready'",
      `m.trashed_at IS ${query.trash ? "NOT " : ""}NULL`,
      ...(query.folder === undefined ? [] : [`m.folder = ${bind(query.folder)}`]),
      ...(query.kind === undefined ? [] : [`m.type LIKE ${bind(`${query.kind}/%`)}`]),
      ...(query.text === undefined
        ? []
        : [`LOWER(m.name) LIKE ${bind(`%${literal(query.text.toLowerCase())}%`)} ESCAPE '!'`]),
    ]
    if (query.cursor) {
      const { at, id } = query.cursor
      where.push(`(m.created_at < ${bind(at)} OR (m.created_at = ${bind(at)} AND m.id < ${bind(id)}))`)
    }
    return `SELECT ${COLUMNS(dialect)}, ${USES} FROM cms_media m WHERE ${where.join(" AND ")} ORDER BY m.created_at DESC, m.id DESC LIMIT ${MEDIA_PAGE + 1}`
  })}`
  const items = rows.slice(0, MEDIA_PAGE).map((row) => adminMedia(site, row))
  const last = items.at(-1)
  return {
    items,
    nextCursor:
      rows.length > MEDIA_PAGE && last
        ? toBase64Url(new TextEncoder().encode(JSON.stringify([last.createdAt, last.id])))
        : null,
  }
}

/** The folders that hold a file, by name. */
export async function mediaFolders({ db, tenant }: Pick<MediaSite, "db" | "tenant">): Promise<string[]> {
  const rows = await db.sql<{
    folder: string
  }>`SELECT DISTINCT folder FROM cms_media WHERE tenant_id = ${tenant} AND status = 'ready' AND trashed_at IS NULL AND folder <> '' ORDER BY folder`
  return rows.map(({ folder }) => folder)
}

/** Drops the uploads of every site that no `complete` followed within a day, each with its reservation and its bytes. */
export async function sweepUploads(
  db: Database,
  store: BlobStore,
  { now = new Date(), log }: { now?: Date; log?: { error(error: unknown, message: string): void } } = {},
): Promise<void> {
  const before = new Date(now.getTime() - UPLOAD_LIFETIME)
  const rows = await db.sql<{
    tenant_id: string
    id: string
  }>`SELECT tenant_id, id FROM cms_media WHERE status = 'uploading' AND created_at < ${before} ORDER BY created_at LIMIT 100`
  for (const { tenant_id: tenant, id } of rows) {
    try {
      await discard({ db, tenant, store, now }, id)
    } catch (error) {
      const logger = log ?? useLogger().child({ name: "cms" })
      logger.error(error, `cms: the abandoned upload ${id} of ${tenant} could not be dropped`)
    }
  }
}
