import type { BlobStore } from "@hamur/blob"
import type { Database } from "@hamur/db"
import { createError, useLogger, type HamurEvent, type SqlFragment } from "hamur/server"
import { fromBase64Url, readImageMeta, toBase64Url } from "hamur/server/internal"
import type { CmsMedia } from "../types.ts"
import { tenantBlobPath } from "./keys.ts"
import { cleanMedia, HEAD_BYTES, UncleanMedia } from "./media-clean.ts"
import { extensionOf, isAnimated, sniffMedia, takesType } from "./media-type.ts"
import type { MediaFile, MediaUrls } from "./media-url.ts"
import { bindAs, iso, statement, type Bind, type Dialect } from "./publish.ts"
import { listed, lockUsage, METRIC } from "./media-usage.ts"
import {
  announced,
  announceUpload,
  differs,
  unannounced,
  type MediaAnnouncement,
  type MediaChange,
} from "./media-writes.ts"
import { contains, startsWith } from "./text-match.ts"
import { settingsOf } from "./tenants.ts"
import { countedBatch, limitIn, type PlanLimits } from "./usage.ts"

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
  /** The limits of the plans of `cms.plans`. */
  limits: PlanLimits
  urls: MediaUrls
  uploadURL(upload: StagedUpload): Promise<string>
  /** How a committed change is announced; default `enqueue("cms:announce", …)`. */
  announce?(announcement: MediaAnnouncement): Promise<void>
}

/** What a write of one row needs of its site. */
type Writing = Pick<MediaSite, "db" | "tenant" | "user" | "now" | "store" | "announce">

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
  as_is: number | string
  replaces: string | null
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
/** How long the URL of an upload is signed for, in seconds. */
export const UPLOAD_TTL = 900
/** A reservation ends this long after its row. A `PUT` is checked when it starts, so one that started in time has until then to end and be completed. */
const RESERVED_FOR = 7_200_000
/** What a `PUT` slower still left behind is looked for once more this much later. */
const LATE_PUT = 86_400_000
/** A blob that could not be deleted is tried again this much later, so it keeps no other upload waiting. */
const RETRY_AFTER = 3_600_000
/** The largest file of a library: what one `PUT` to a bucket takes. */
const FILE_MAX = 5_000_000_000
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

const notCleaned = (name: string) =>
  createError({
    status: 415,
    message: `The metadata of ${name} could not be removed, so the file was not kept. Save the picture again as a JPEG or PNG and upload that.`,
  })

const column = (dialect: Dialect) => (dialect === "mysql" ? "`key`" : '"key"')

const COLUMNS = (dialect: Dialect) =>
  `m.id, m.${column(dialect)} AS ${column(dialect)}, m.name, m.folder, m.type, m.bytes, m.reserved_bytes, m.width, m.height, m.as_is, m.replaces, m.alt, m.focal_x, m.focal_y, m.version, m.status, m.trashed_at, m.created_at`

const USES = "(SELECT COUNT(*) FROM cms_media_usage u WHERE u.tenant_id = m.tenant_id AND u.media_id = m.id) AS uses"

const isTrashed = (row: Row) => row.trashed_at !== null && row.trashed_at !== undefined

const fileOf = (row: Row): MediaFile => ({
  id: row.id,
  type: row.type,
  bytes: Number(row.bytes),
  width: row.width === null ? null : Number(row.width),
  height: row.height === null ? null : Number(row.height),
  asIs: Number(row.as_is) !== 0,
  version: Number(row.version),
})

function adminMedia({ urls }: Pick<MediaSite, "urls">, row: Row): AdminMedia {
  const media = fileOf(row)
  const { asIs: _, ...file } = media
  return {
    ...file,
    name: row.name,
    folder: row.folder,
    alt: row.alt,
    focal: row.focal_x === null || row.focal_y === null ? null : { x: Number(row.focal_x), y: Number(row.focal_y) },
    url: urls.url(media),
    thumb: urls.thumb(media),
    uses: Number(row.uses ?? 0),
    trashed: isTrashed(row),
    createdAt: iso(row.created_at)!,
  }
}

const rowAt = async (db: Database, tenant: string, id: string): Promise<Row | undefined> =>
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

const percent = (part: number) => `${Number((part * 100).toFixed(2))}%`

/** The files `ids` of the site of `tenant` as a page shows them, by id; one that is not complete, in the trash or another site's is left out. */
export async function mediaOf(
  { db, tenant, urls }: Pick<MediaSite, "db" | "tenant" | "urls">,
  ids: readonly string[],
): Promise<ReadonlyMap<string, CmsMedia>> {
  const rows = await db.sql<Row>`${statement(
    (bind, dialect) =>
      `SELECT ${COLUMNS(dialect)} FROM cms_media m WHERE m.tenant_id = ${bind(tenant)} AND m.status = 'ready' AND m.trashed_at IS NULL AND m.id IN (${listed(bind, dialect, ids)})`,
  )}`
  return new Map(
    rows.map((row) => {
      const file = fileOf(row)
      const media: CmsMedia = {
        url: urls.url(file),
        alt: row.alt ?? "",
        ...(file.width === null || file.height === null ? {} : { width: file.width, height: file.height }),
        type: file.type,
        position:
          row.focal_x === null || row.focal_y === null
            ? "50% 50%"
            : `${percent(Number(row.focal_x))} ${percent(Number(row.focal_y))}`,
      }
      return [file.id, media]
    }),
  )
}

/** The row of an upload not completed yet, as its URL was signed. */
export async function stagedUpload(db: Database, tenant: string, id: string): Promise<StagedUpload | undefined> {
  const row = await rowAt(db, tenant, id)
  return row?.status === "uploading"
    ? { tenant, id, key: row.key, type: row.type, bytes: Number(row.reserved_bytes) }
    : undefined
}

/** What the site of `tenant` may hold, `undefined` without a limit, and the types its settings add. */
async function rulesOf({ db, tenant, limits }: MediaSite): Promise<{ limit: number | undefined; types: string[] }> {
  const row = await db.first<{
    plan: string
    settings: unknown
  }>`SELECT plan, settings FROM cms_tenants WHERE id = ${tenant}`
  const listed = row ? settingsOf(row.settings).mediaTypes : undefined
  return {
    limit: row && limitIn(limits, { id: tenant, plan: row.plan }, "media_bytes"),
    types: Array.isArray(listed)
      ? listed.filter((type) => typeof type === "string").map((type) => type.toLowerCase())
      : [],
  }
}

const whole = (bind: Bind, dialect: Dialect, value: number) =>
  dialect === "postgres" ? `CAST(${bind(value)} AS bigint)` : bind(value)

/** What a write is about to do to the rows `heldBytes` sums. */
interface HeldChange {
  /** An upload added, for the file `file`: the one it replaces, else itself. */
  added?: { file: string; bytes: number }
  /** A file that holds `bytes` from now. */
  stored?: { id: string; bytes: number }
  /** An upload whose reservation ends. */
  ended?: string
}

/** The larger of the bytes and the reservations of one file `t`. */
const ROOM = "CASE WHEN SUM(t.b) > SUM(t.r) THEN SUM(t.b) ELSE SUM(t.r) END"

/**
 * The bytes the site holds, from the rows themselves, so a reservation is given back exactly when its row stops holding it. A file and
 * the uploads that are to replace it hold the larger of the two, since they never count together.
 */
function heldBytes(bind: Bind, dialect: Dialect, tenant: string, { added, stored, ended }: HeldChange = {}): string {
  const bytes = stored
    ? `CASE WHEN id = ${bind(stored.id)} THEN ${whole(bind, dialect, stored.bytes)} ELSE bytes END`
    : "bytes"
  const reserved =
    ended === undefined ? "reserved_bytes" : `CASE WHEN id = ${bind(ended)} THEN 0 ELSE reserved_bytes END`
  const rows = `SELECT COALESCE(replaces, id) AS file, ${bytes} AS b, ${reserved} AS r FROM cms_media WHERE tenant_id = ${bind(tenant)}`
  const more = added
    ? ` UNION ALL SELECT ${bindAs(bind, dialect, added.file, "text")}, 0, ${whole(bind, dialect, added.bytes)}`
    : ""
  return `(SELECT COALESCE(SUM(g.room), 0) FROM (SELECT ${ROOM} AS room FROM (${rows}${more}) t GROUP BY t.file) g)`
}

/** The bytes each of the sites in `list` holds, as `heldBytes` sums them. */
export const heldBySite = (list: string): string =>
  `SELECT g.tenant_id, SUM(g.room) AS value FROM (SELECT t.tenant_id, ${ROOM} AS room FROM (SELECT tenant_id, COALESCE(replaces, id) AS file, bytes AS b, reserved_bytes AS r FROM cms_media WHERE tenant_id IN (${list})) t GROUP BY t.tenant_id, t.file) g GROUP BY g.tenant_id`

/** The statement that counts the bytes a site holds from its rows. */
export const countUsage = (tenant: string): SqlFragment =>
  statement(
    (bind, dialect) =>
      `UPDATE cms_usage SET value = ${heldBytes(bind, dialect, tenant)} WHERE tenant_id = ${bind(tenant)} AND metric = ${METRIC}`,
  )

interface MediaWrite {
  action: string
  /** What the write requires of the row beside its tenant and id. */
  where(bind: Bind, dialect: Dialect): string
  run(bind: Bind, dialect: Dialect): string
  /** Set for a change of a file pages may show, which leaves a row until it is announced. */
  change?: MediaChange
  /** Records the blob path of the row for the sweep, which deletes it where the request does not get to it. */
  dropsPath?: true
}

/**
 * One write of the row `id` as one `db.batch`: the counter's lock, the audit row of what the write is about to change, the write, then
 * the count; then the announce of a `change`. `false` when no row met `where`, and then nothing was written.
 */
async function writeRow(site: Writing, id: string, write: MediaWrite, also: SqlFragment[] = []): Promise<boolean> {
  const { db, tenant } = site
  const guard = (bind: Bind, dialect: Dialect) =>
    `tenant_id = ${bind(tenant)} AND id = ${bind(id)} AND ${write.where(bind, dialect)}`
  const audit = statement((bind, dialect) => {
    const text = (value: string | null) => bindAs(bind, dialect, value, "text")
    return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, entry_id, version) SELECT tenant_id, ${text(crypto.randomUUID())}, ${bindAs(bind, dialect, site.now ?? new Date(), "timestamptz")}, ${text(site.user ?? null)}, ${text(write.action)}, id, version FROM cms_media WHERE ${guard(bind, dialect)}`
  })
  const path = statement(
    (bind, dialect) =>
      `INSERT INTO cms_media_uploads (tenant_id, id, ${column(dialect)}, expires_at) SELECT tenant_id, ${bindAs(bind, dialect, crypto.randomUUID(), "text")}, ${column(dialect)}, ${bindAs(bind, dialect, site.now ?? new Date(), "timestamptz")} FROM cms_media WHERE ${guard(bind, dialect)}`,
  )
  const change = statement((bind, dialect) => `${write.run(bind, dialect)} WHERE ${guard(bind, dialect)}`)
  const writeId = crypto.randomUUID()
  const [, written] = await db.batch([
    db.run`${lockUsage(tenant)}`,
    db.run`${audit}`,
    ...(write.change ? [db.run`${unannounced(writeId, write.change, guard)}`] : []),
    ...(write.dropsPath ? [db.run`${path}`] : []),
    db.run`${change}`,
    ...also.map((fragment) => db.run`${fragment}`),
    db.run`${countUsage(tenant)}`,
  ])
  if (written.changes === 0) return false
  if (write.change) await announced(site, id, writeId)
  return true
}

/** A change that shows on every page with the file. */
const VISIBLE: MediaChange = { shows: () => "1 = 1" }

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

/** The first `length` characters of `text`, without half of one. */
const cut = (text: string, length: number) => text.slice(0, Math.max(0, length)).replace(/[\ud800-\udbff]$/, "")

/** Where the extension of `name` starts, its end for a name with none of a usual length. */
function extensionAt(name: string): number {
  const dot = name.lastIndexOf(".")
  return dot > 0 && name.length - dot <= 20 ? dot : name.length
}

/** `photo.jpg` as `photo-2.jpg`, within the column. */
function numbered(name: string, n: number): string {
  if (n < 2) return name
  const at = extensionAt(name)
  const end = `-${n}${name.slice(at)}`
  return `${cut(name, Math.min(at, TEXT_MAX - end.length))}${end}`
}

/** `name`, numbered when another file of the folder, one in the trash too, has it. */
async function freeName({ db, tenant }: MediaSite, folder: string, name: string, self = ""): Promise<string> {
  const at = extensionAt(name)
  const stem = cut(name, Math.min(at, TEXT_MAX - 20 - (name.length - at)))
  const rows = await db.sql<{ name: string }>`${statement(
    (bind, dialect) =>
      `SELECT name FROM cms_media WHERE tenant_id = ${bind(tenant)} AND folder = ${bind(folder)} AND id <> ${bind(self)} AND ${startsWith(bind, dialect, "name", stem)}`,
  )}`
  const taken = new Set(rows.map((row) => row.name))
  let n = 1
  while (taken.has(numbered(name, n))) n++
  return numbered(name, n)
}

const MEDIA_TYPE = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/

const UPLOAD_KEYS = ["name", "type", "bytes", "folder", "alt", "focal", "replaces"]

/**
 * An upload of `{ name, type, bytes, folder?, alt?, focal?, replaces? }`, `alt` its alternative text, `focal` its focal point and `replaces` the id of the file whose place it is to take: its row with `bytes`
 * reserved against the plan, and the URL its bytes are sent to with one `PUT` of exactly that type and size. The id and the blob path are
 * the server's own; a taken name gets a number.
 */
export async function reserveUpload(
  site: MediaSite,
  body: Record<string, unknown>,
): Promise<{ id: string; uploadURL: string }> {
  const { db, tenant } = site
  const other = Object.keys(body).find((key) => !UPLOAD_KEYS.includes(key))
  if (other !== undefined)
    throw bad(`an upload has no key ${shown(other)}; it takes name, type, bytes, folder, alt, focal and replaces`)
  const name = nameOf(body.name)
  const folder = folderOf(body.folder)
  const type = typeof body.type === "string" ? body.type.toLowerCase() : ""
  if (type.length > 127 || !MEDIA_TYPE.test(type))
    throw bad(`type must be a media type such as "image/png" (got ${shown(body.type)})`)
  const { bytes } = body
  if (typeof bytes !== "number" || !Number.isSafeInteger(bytes) || bytes < 1)
    throw bad(`bytes must be the size of the file, an integer from 1 (got ${shown(bytes)})`)
  if (bytes > FILE_MAX)
    throw createError({
      status: 413,
      message: `This file is ${shownBytes(bytes)}; a file holds at most ${shownBytes(FILE_MAX)}.`,
    })
  const replaces = body.replaces === undefined ? null : body.replaces
  if (replaces !== null && typeof replaces !== "string")
    throw bad(`replaces must be the id of a file (got ${shown(replaces)})`)
  const alt = altOf(body.alt)
  const focal = focalOf(body.focal)
  if (replaces !== null && (alt !== null || focal !== null))
    throw bad(`${alt !== null ? "alt" : "focal"} is for a new file; one that is replaced keeps its own`)
  if (replaces !== null) await liveRow(site, replaces)
  const { limit, types } = await rulesOf(site)
  if (!takesType(type, types)) throw notTaken(type)
  if (limit !== undefined && bytes > limit) throw overPlan(limit)
  const id = crypto.randomUUID()
  const key = tenantBlobPath(tenant, FOLDER, id)
  const uploadURL = await site.uploadURL({ tenant, id, key, type, bytes })
  const now = site.now ?? new Date()
  for (let attempt = 1; ; attempt++) {
    const free = await freeName(site, folder, name)
    const insert = statement((bind, dialect) => {
      const text = (value: string) => bindAs(bind, dialect, value, "text")
      const values = [
        ...[tenant, id, key, free, folder, type].map(text),
        "0",
        whole(bind, dialect, bytes),
        "'uploading'",
        bindAs(bind, dialect, now, "timestamptz"),
        bindAs(bind, dialect, replaces, "text"),
        bindAs(bind, dialect, alt, "text"),
        // Numbers the check leaves from 0 to 1, written out: a bound null has no type in this SELECT.
        focal === null ? "NULL" : String(focal.x),
        focal === null ? "NULL" : String(focal.y),
      ]
      const from = `FROM cms_usage WHERE tenant_id = ${bind(tenant)} AND metric = ${METRIC}`
      const added = { file: replaces ?? id, bytes }
      const room =
        limit === undefined
          ? ""
          : ` AND ${heldBytes(bind, dialect, tenant, { added })} <= ${whole(bind, dialect, limit)}`
      const conflict =
        dialect === "mysql" ? "ON DUPLICATE KEY UPDATE cms_media.id = cms_media.id" : "ON CONFLICT DO NOTHING"
      return `INSERT INTO cms_media (tenant_id, id, ${column(dialect)}, name, folder, type, bytes, reserved_bytes, status, created_at, replaces, alt, focal_x, focal_y) SELECT ${values.join(", ")} ${from}${room} ${conflict}`
    })
    const signed = statement(
      (bind, dialect) =>
        `INSERT INTO cms_media_uploads (tenant_id, id, ${column(dialect)}, user_id, expires_at) SELECT tenant_id, id, ${column(dialect)}, ${bindAs(bind, dialect, site.user ?? null, "text")}, ${bindAs(bind, dialect, new Date(now.getTime() + RESERVED_FOR), "timestamptz")} FROM cms_media WHERE tenant_id = ${bind(tenant)} AND id = ${bind(id)}`,
    )
    // Judged by the second insert: a client with CLIENT_FOUND_ROWS counts the row a conflict on MySQL leaves as it is.
    const { results } = await countedBatch(db, { tenant, metric: "media_bytes", limit, count: countUsage(tenant) }, [
      insert,
      signed,
    ])
    if (results[1]!.changes > 0) break
    const taken =
      await db.first`SELECT id FROM cms_media WHERE tenant_id = ${tenant} AND folder = ${folder} AND name = ${free}`
    if (!taken && limit !== undefined) throw overPlan(limit)
    if (attempt === NAME_TRIES) throw createError({ status: 409, message: `${name} was just added; try again` })
  }
  return { id, uploadURL }
}

/** Deletes the blobs `keys` of the file `id`, all it has without them, once its row is gone; one that cannot be deleted is logged and left to the sweep. */
async function dropBlobs(
  { store, tenant }: Pick<MediaSite, "store" | "tenant">,
  id: string,
  keys?: string[],
): Promise<void> {
  try {
    const stored = keys ?? (await store.list({ prefix: tenantBlobPath(tenant, FOLDER, id) })).blobs
    await store.delete(stored.map((blob) => (typeof blob === "string" ? blob : blob.pathname)))
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(error, `cms: the stored bytes of media file ${id} of ${tenant} could not be deleted`)
  }
}

/**
 * Takes an upload away, its reservation with it, unless another request completed it meanwhile: `false`. The row of its signed URL
 * stays until the reservation would have ended, since a bucket takes the bytes again at that URL.
 */
async function discard(
  site: Writing,
  id: string,
  action = "media:refuse",
  more?: (bind: Bind) => string,
): Promise<boolean> {
  const gone = await writeRow(site, id, {
    action,
    where: (bind) => `status = 'uploading'${more ? ` AND ${more(bind)}` : ""}`,
    run: () => "DELETE FROM cms_media",
  })
  if (gone) await dropBlobs(site, id)
  return gone
}

/** Ends an upload the site's user reserved and will not complete, so its reservation is given back at once. */
export async function cancelUpload(site: MediaSite, id: string): Promise<void> {
  const { user } = site
  const own = (bind: Bind) =>
    `EXISTS (SELECT 1 FROM cms_media_uploads u WHERE u.tenant_id = cms_media.tenant_id AND u.id = cms_media.id AND u.user_id = ${bind(user!)})`
  if (!user || !(await discard(site, id, "media:cancel", own))) throw noFile(id)
}

/** An upload whose bytes were read: where they are kept, and what they are. */
interface Judged {
  key: string
  type: string
  /** The size of the copy, which is smaller than the upload when metadata was left out. */
  bytes: number
  width: number | null
  height: number | null
  asIs: boolean
}

/** The folder of a site's blobs. No `src` of the image endpoint names a folder that starts with a dot, so the app's own prefix reaches none of them. */
const FOLDER = ".media"

const PICTURES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/svg+xml": "svg",
}

/** The size of a picture from its first bytes; none for another file. */
function sizeOf(head: Uint8Array, type: string): { width: number; height: number } | undefined {
  const extension = PICTURES[type]
  if (extension === undefined) return undefined
  try {
    const { width, height } = readImageMeta(head, extension)
    return width > 0 && height > 0 ? { width: Math.round(width), height: Math.round(height) } : undefined
  } catch {
    return undefined
  }
}

/** A read of a blob with none of a request's own headers, whose range or ETag would change it. */
const plainRead = () => ({ request: new Request("http://blob.invalid/") }) as HamurEvent

/** Records a path no row names yet, so `sweepUploads` deletes what is there unless the write that names it ends the record. */
async function recordPath({ db, tenant, now = new Date() }: MediaSite, id: string, key: string): Promise<void> {
  const expires = new Date(now.getTime() + RESERVED_FOR)
  await db.run`${statement(
    (bind, dialect) =>
      `INSERT INTO cms_media_uploads (tenant_id, id, ${column(dialect)}, expires_at) VALUES (${bind(tenant)}, ${bind(id)}, ${bind(key)}, ${bind(expires)})`,
  )}`
}

/**
 * Reads what was uploaded to the path of `row`, once, into a new path of the file `id` that no upload URL names, so the bytes served are the bytes
 * judged here: at most those reserved, of a type the site takes by what they are, and without the metadata `cleanMedia` removes. Anything else is
 * deleted with its row. `copy` is in the new path, which is recorded under it first.
 */
async function judge(site: MediaSite, id: string, row: Row, types: readonly string[], copy: string): Promise<Judged> {
  const { store, tenant } = site
  const reserved = Number(row.reserved_bytes)
  const staged = await store.head(row.key)
  if (!staged) throw createError({ status: 409, message: `${row.name} has not been uploaded yet` })
  const refuse = async (error: Error): Promise<never> => {
    await discard(site, row.id)
    throw error
  }
  if (staged.size > reserved) return refuse(overReserved(staged.size, reserved))
  const { body: sent } = await store.serve(plainRead(), row.key)
  const reader = (sent ?? new Blob([]).stream()).getReader() as ReadableStreamDefaultReader<Uint8Array>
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
  const clean = cleanMedia(head)
  const cleaned = (clean ? rest.pipeThrough(clean) : rest).getReader()
  let stored = 0
  let unclean = false
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await cleaned.read()
        if (done) return controller.close()
        stored += value.length
        controller.enqueue(value)
      } catch (error) {
        unclean = error instanceof UncleanMedia
        throw error
      }
    },
    cancel: (reason) => cleaned.cancel(reason),
  })
  const key = tenantBlobPath(tenant, FOLDER, `${id}.${copy}.${extensionOf(type)}`)
  await recordPath(site, copy, key)
  try {
    await store.put(key, body, { contentType: type })
  } catch (error) {
    const refusal = bytes > reserved ? overReserved(bytes, reserved) : unclean ? notCleaned(row.name) : undefined
    if (!refusal) throw error
    await dropBlobs(site, id, [key])
    return refuse(refusal)
  }
  const size = sizeOf(head, type)
  return {
    key,
    type,
    bytes: stored,
    width: size?.width ?? null,
    height: size?.height ?? null,
    asIs: isAnimated(head, type),
  }
}

const kept = (bind: Bind, dialect: Dialect, judged: Judged) =>
  `${column(dialect)} = ${bind(judged.key)}, type = ${bind(judged.type)}, bytes = ${bind(judged.bytes)}, reserved_bytes = 0, width = ${bind(judged.width)}, height = ${bind(judged.height)}, as_is = ${judged.asIs ? 1 : 0}`

/** Whether the sweep has not taken the path recorded under `copy`. */
const unswept = (bind: Bind, tenant: string, copy: string) =>
  `EXISTS (SELECT 1 FROM cms_media_uploads u WHERE u.tenant_id = ${bind(tenant)} AND u.id = ${bind(copy)} AND u.swept = 0)`

/** An upload of the site that waits for its `complete`. */
async function uploadAt({ db, tenant }: MediaSite, id: string): Promise<Row> {
  const row = await rowAt(db, tenant, id)
  if (!row) throw noFile(id)
  if (row.status !== "uploading") throw createError({ status: 409, message: `${row.name} was uploaded already` })
  return row
}

const replacement = (name: string) =>
  createError({ status: 409, message: `${name} was uploaded for the place of another file; replace that file with it` })

/** Ends an upload: the bytes judged, then the row `ready` with what they are, under the plan as it is now. */
export async function completeUpload(site: MediaSite, id: string): Promise<AdminMedia> {
  const { tenant } = site
  const row = await uploadAt(site, id)
  if (row.replaces !== null) throw replacement(row.name)
  const { limit, types } = await rulesOf(site)
  const copy = crypto.randomUUID()
  const judged = await judge(site, id, row, types, copy)
  const named = statement(
    (bind, dialect) =>
      `DELETE FROM cms_media_uploads WHERE tenant_id = ${bind(tenant)} AND id = ${bind(copy)} AND EXISTS (SELECT 1 FROM cms_media m WHERE m.tenant_id = ${bind(tenant)} AND m.id = ${bind(id)} AND m.${column(dialect)} = ${bind(judged.key)})`,
  )
  const write: MediaWrite = {
    action: "media:upload",
    where: (bind, dialect) => {
      const change = { stored: { id, bytes: judged.bytes }, ended: id }
      return `status = 'uploading' AND reserved_bytes >= ${bind(judged.bytes)} AND ${unswept(bind, tenant, copy)}${limit === undefined ? "" : ` AND ${heldBytes(bind, dialect, tenant, change)} <= ${whole(bind, dialect, limit)}`}`
    },
    run: (bind, dialect) => `UPDATE cms_media SET ${kept(bind, dialect, judged)}, status = 'ready'`,
  }
  if (!(await writeRow(site, id, write, [named]))) {
    await dropBlobs(site, id, [judged.key])
    await uploadAt(site, id)
    await discard(site, id)
    throw limit === undefined ? noFile(id) : overPlan(limit)
  }
  await announceUpload(tenant, id)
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
  const { tenant } = site
  const before = await liveRow(site, id)
  if (Number(before.version) !== version) throw changedFile(before.name, version, Number(before.version))
  const row = await uploadAt(site, upload)
  if (row.replaces !== null && row.replaces !== id) throw replacement(row.name)
  const { limit, types } = await rulesOf(site)
  const copy = crypto.randomUUID()
  const judged = await judge(site, id, row, types, copy)
  // MySQL refuses a subquery on the table a write changes, but not one it has to store first, as an aggregate is.
  const waiting = (bind: Bind) =>
    `(SELECT w.held FROM (SELECT SUM(reserved_bytes) AS held FROM cms_media WHERE tenant_id = ${bind(tenant)} AND id = ${bind(upload)} AND status = 'uploading') w)`
  const ended = statement(
    (bind, dialect) =>
      `DELETE FROM cms_media WHERE tenant_id = ${bind(tenant)} AND id = ${bind(upload)} AND status = 'uploading' AND (SELECT w.made FROM (SELECT COUNT(*) AS made FROM cms_media WHERE tenant_id = ${bind(tenant)} AND id = ${bind(id)} AND ${column(dialect)} = ${bind(judged.key)}) w) = 1`,
  )
  // The record of the copy names the old bytes from here, so the sweep deletes them where the request could not.
  const recorded = statement(
    (bind, dialect) =>
      `UPDATE cms_media_uploads SET ${column(dialect)} = ${bind(before.key)}, expires_at = ${bind(site.now ?? new Date())} WHERE tenant_id = ${bind(tenant)} AND id = ${bind(copy)} AND EXISTS (SELECT 1 FROM cms_media m WHERE m.tenant_id = ${bind(tenant)} AND m.id = ${bind(id)} AND m.${column(dialect)} = ${bind(judged.key)})`,
  )
  const done = await writeRow(
    site,
    id,
    {
      action: "media:replace",
      where: (bind, dialect) => {
        const change = { stored: { id, bytes: judged.bytes }, ended: upload }
        return `status = 'ready' AND trashed_at IS NULL AND version = ${bind(version)} AND ${waiting(bind)} IS NOT NULL AND ${unswept(bind, tenant, copy)}${limit === undefined ? "" : ` AND ${heldBytes(bind, dialect, tenant, change)} <= ${whole(bind, dialect, limit)}`}`
      },
      run: (bind, dialect) => `UPDATE cms_media SET ${kept(bind, dialect, judged)}, version = version + 1`,
      change: VISIBLE,
    },
    [ended, recorded],
  )
  if (!done) {
    await dropBlobs(site, id, [judged.key])
    await uploadAt(site, upload)
    const now = await liveRow(site, id)
    if (Number(now.version) !== version) throw changedFile(now.name, version, Number(now.version))
    throw overPlan(limit ?? 0)
  }
  await dropBlobs(site, id, [row.key, before.key])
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

function altOf(alt: unknown = null): string | null {
  if (alt === null || (typeof alt === "string" && alt.length <= ALT_MAX)) return alt
  throw bad(`alt must be null or a text of at most ${ALT_MAX} characters`)
}

const numberIn = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1

function focalOf(focal: unknown = null): { x: number; y: number } | null {
  if (focal === null) return null
  const { x, y } = Object(focal) as { x?: unknown; y?: unknown }
  if (!numberIn(x) || !numberIn(y)) throw bad(`focal must be null or { x, y }, each from 0 to 1 (got ${shown(focal)})`)
  return { x, y }
}

/** Changes those of the name, the folder, the alternative text and the focal point of a file that `body` holds; the others and its URL stay. */
export async function editMedia(site: MediaSite, id: string, body: Record<string, unknown>): Promise<AdminMedia> {
  const other = Object.keys(body).find((key) => !["name", "folder", "alt", "focal"].includes(key))
  if (other !== undefined)
    throw bad(`a file has no key ${shown(other)} to change; it takes name, folder, alt and focal`)
  const row = await liveRow(site, id)
  const alt = altOf(body.alt)
  const focal = focalOf(body.focal)
  const place: Array<[column: string, value: string]> = [
    ...(body.name === undefined ? [] : [["name", nameOf(body.name)] as [string, string]]),
    ...(body.folder === undefined ? [] : [["folder", folderOf(body.folder)] as [string, string]]),
  ]
  const onPages: Array<[column: string, value: string | number | null]> = [
    ...(body.alt === undefined ? [] : [["alt", alt] as [string, string | null]]),
    ...(body.focal === undefined
      ? []
      : ([
          ["focal_x", focal?.x ?? null],
          ["focal_y", focal?.y ?? null],
        ] as Array<[string, number | null]>)),
  ]
  const given = [...place, ...onPages]
  if (!given.length) return readMedia(site, id)
  const taken = async (now: Row) => {
    const { name, folder } = { name: now.name, folder: now.folder, ...Object.fromEntries(place) }
    return (name !== now.name || folder !== now.folder) && (await freeName(site, folder, name, id)) !== name
      ? createError({
          status: 409,
          message: `${folder === "" ? "" : `${folder}/`}${name} is the name of another file, perhaps one in the trash`,
        })
      : undefined
  }
  const refusal = await taken(row)
  if (refusal) throw refusal
  const done = await writeRow(site, id, {
    action: "media:update",
    where: () => "status = 'ready' AND trashed_at IS NULL",
    run: (bind) => `UPDATE cms_media SET ${given.map(([name, value]) => `${name} = ${bind(value)}`).join(", ")}`,
    change: {
      shows: (bind, dialect) =>
        onPages.map(([name, value]) => differs(bind, dialect, name, value)).join(" OR ") || "1 = 0",
    },
  }).catch(async (error: unknown) => {
    throw (await taken(await liveRow(site, id))) ?? error
  })
  if (!done) await liveRow(site, id)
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

/** The 409 of a file that entries name, until the request says `confirm`. */
function confirmed(row: Row, confirm: boolean, what: string): void {
  const uses = Number(row.uses)
  if (!confirm && uses > 0)
    throw createError({
      status: 409,
      message: `${row.name} is used by ${uses === 1 ? "1 entry" : `${uses} entries`}; send confirm: true to ${what}`,
    })
}

/** The same in the write itself, for an entry saved since the row was read. */
const unused = (confirm: boolean) =>
  confirm
    ? ""
    : " AND NOT EXISTS (SELECT 1 FROM cms_media_usage u WHERE u.tenant_id = cms_media.tenant_id AND u.media_id = cms_media.id)"

/** A file to the trash: its URLs answer 404 at once. A write that found the file changed meanwhile asks again. */
export async function trashMedia(site: MediaSite, id: string, confirm: boolean): Promise<AdminMedia> {
  confirmed(await liveRow(site, id), confirm, "move it to the trash")
  const done = await writeRow(site, id, {
    action: "media:trash",
    where: () => `status = 'ready' AND trashed_at IS NULL${unused(confirm)}`,
    run: (bind) => `UPDATE cms_media SET trashed_at = ${bind(site.now ?? new Date())}`,
    change: VISIBLE,
  })
  return done ? readMedia(site, id) : trashMedia(site, id, confirm)
}

const notInTrash = (name: string) => createError({ status: 409, message: `${name} is not in the trash` })

/** A file out of the trash. */
export async function restoreMedia(site: MediaSite, id: string): Promise<AdminMedia> {
  const row = await storedRow(site, id)
  const done = await writeRow(site, id, {
    action: "media:restore",
    where: () => "status = 'ready' AND trashed_at IS NOT NULL",
    run: () => "UPDATE cms_media SET trashed_at = NULL",
    change: VISIBLE,
  })
  if (!done) throw notInTrash(row.name)
  return readMedia(site, id)
}

/** Deletes a file from the trash: its row and its usage in one batch, then its bytes. A write that found the file changed meanwhile asks again. */
export async function deleteMedia(site: MediaSite, id: string, confirm: boolean): Promise<void> {
  const { tenant } = site
  const row = await storedRow(site, id)
  if (!isTrashed(row)) throw notInTrash(row.name)
  confirmed(row, confirm, "delete it")
  const usage = statement(
    (bind) =>
      `DELETE FROM cms_media_usage WHERE tenant_id = ${bind(tenant)} AND media_id = ${bind(id)} AND NOT EXISTS (SELECT 1 FROM cms_media WHERE tenant_id = ${bind(tenant)} AND id = ${bind(id)})`,
  )
  const done = await writeRow(
    site,
    id,
    {
      action: "media:delete",
      where: () => `status = 'ready' AND trashed_at IS NOT NULL${unused(confirm)}`,
      run: () => "DELETE FROM cms_media",
      dropsPath: true,
    },
    [usage],
  )
  if (!done) return deleteMedia(site, id, confirm)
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
      ...(query.text === undefined ? [] : [contains(bind, dialect, "m.name", query.text)]),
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

/** Takes a recorded path for deletion, unless a complete or a replace gave its file that path meanwhile; under the counter's lock, as every media write is. */
async function claimPath(db: Database, tenant: string, id: string, key: string): Promise<boolean> {
  const claim = statement(
    (bind, dialect) =>
      `UPDATE cms_media_uploads SET swept = 1 WHERE tenant_id = ${bind(tenant)} AND id = ${bind(id)} AND swept = 0 AND ${column(dialect)} = ${bind(key)}`,
  )
  const [, claimed] = await db.batch([db.run`${lockUsage(tenant)}`, db.run`${claim}`])
  return claimed.changes > 0
}

/**
 * Of every site: ends the uploads no `complete` followed while their reservation held, and deletes what was sent to the URL of each
 * upload whose time is over, also of one that was refused, cancelled or completed, and what a complete, a replace or a delete left at a path no file has. A day
 * later the path is cleared a last time, for a `PUT` that had not ended, and forgotten. Takes no upload after the time `until`, in ms.
 */
export async function sweepUploads(
  db: Database,
  store: BlobStore,
  {
    now = new Date(),
    until = Infinity,
    log,
  }: { now?: Date; until?: number; log?: { error(error: unknown, message: string): void } } = {},
): Promise<void> {
  const late = new Date(now.getTime() - LATE_PUT)
  const rows = await db.sql<{ tenant_id: string; id: string; key: string; swept: number | string }>`${statement(
    (bind, dialect) =>
      `SELECT tenant_id, id, ${column(dialect)} AS ${column(dialect)}, swept FROM cms_media_uploads WHERE (swept = 0 AND expires_at <= ${bind(now)}) OR (swept = 1 AND expires_at <= ${bind(late)}) ORDER BY expires_at LIMIT 100`,
  )}`
  for (const { tenant_id: tenant, id, key, swept } of rows) {
    if (Date.now() >= until) return
    try {
      const last = Number(swept) !== 0
      if (!last) {
        await discard({ db, tenant, store, now }, id, "media:expire")
        if (!(await claimPath(db, tenant, id, key))) continue
      }
      await store.delete(key)
      if (last) await db.run`DELETE FROM cms_media_uploads WHERE tenant_id = ${tenant} AND id = ${id}`
    } catch (error) {
      const logger = log ?? useLogger().child({ name: "cms" })
      logger.error(error, `cms: the ended upload ${id} of site ${tenant} could not be dropped`)
      const next = new Date((Number(swept) === 0 ? now : late).getTime() + RETRY_AFTER)
      await db.run`UPDATE cms_media_uploads SET swept = ${Number(swept)}, expires_at = ${next} WHERE tenant_id = ${tenant} AND id = ${id}`
    }
  }
}
