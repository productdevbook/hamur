import {
  createError,
  enqueue,
  revalidateTag,
  useLogger,
  useStorage,
  withLock,
  type SqlFragment,
  type TaskName,
} from "hamur/server"
import { createSqlFragment, sqlFragment } from "hamur/server/internal"
import type { ContentEntry } from "@hamur/content"
import type { Database } from "@hamur/db"
import { entryTags, settingsTag } from "./cache-tags.ts"
import { dropReads, purgeAgain } from "./cdn.ts"
import { assertEntryFits } from "./entry-size.ts"
import {
  hasNoTranslations,
  holds,
  localeFits,
  placeFree,
  spellingsOf,
  type TranslationPlace,
  type WrittenLocales,
} from "./locales.ts"
import {
  checkMixedRows,
  derivedFields,
  editedRow,
  hiddenRow,
  mergeRows,
  mixedState,
  same,
  type MixedRow,
  type MixedState,
  type MixedWrite,
} from "./mixed.ts"
import {
  dropKept,
  emitFirst,
  emitKept,
  keptBody,
  keptRow,
  listenerFailed,
  listenersId,
  type EntryKey,
} from "./listeners.ts"
import { dropUsage, usageOf } from "./media-usage.ts"
import { announceMedia } from "./media-writes.ts"
import { announceMenus } from "./menus.ts"
import { withoutSlash } from "./paths.ts"
import { refuseDocuments, type AppBlocks } from "./props.ts"
import { slugRedirect, type LeftPath } from "./redirects.ts"
import { sharedOf } from "./shared.ts"
import { isSingleton, SINGLETON_ID } from "./singletons.ts"
import type { KeepOpen, SiteDatabases } from "./databases.ts"
import type { AskRebuild, Rebuild } from "./rebuild.ts"
import {
  claimRetry,
  dropOldWebhooks,
  dropRetry,
  dueRetries,
  insertRetry,
  keepRetry,
  retryId,
  retryWait,
  waitOf,
  RETRY_FOR,
  type Retry,
} from "./retries.ts"
import { dropTyping, mergedSave, typedSave, typingSteps, type SentTyping, type TypingWrite } from "./typing.ts"
import { countedBatch, hasRoom, limitOf, overPlan, type PlanLimits } from "./usage.ts"
import { type EntryWebhook, type SendWebhooks, type Webhooks } from "./webhooks.ts"

export type EntryStatus = "draft" | "scheduled" | "published" | "archived"

/** The review of a draft: it waits for an editor, or an editor sent it back. */
export type EntryReview = "requested" | "changes"

/** The payload of `cms:announce`: the write that moved an entry to `version`. */
export interface Announcement {
  tenant: string
  collection: string
  id: string
  version: number
}

/** Who writes, where, and how the write is announced once it committed. */
export interface Writer {
  db: Database
  tenant: string
  /** The user who writes: the author of a new entry, and the user of its revision and audit row. */
  user?: string | null
  now?: Date
  /** Default `enqueue("cms:announce", announcement)`. */
  announce?(announcement: Announcement): Promise<void>
  /** The collections with `source` and `store: "db"`, whose rows are written over their file entries. */
  mixed?: MixedCollections
  /** Every name of `content.config.ts`; an entry of another collection is added only while the site has it. */
  app?: readonly string[]
  /** The components that are blocks; without them a save keeps only those the entry has. */
  blocks?: AppBlocks
  /** The JSON Schema of a collection, which marks its rich text fields. */
  form?(collection: string): unknown
  /** The limits of the plans; no entry is refused for one without them. */
  limits?: PlanLimits
  /** The locales of `@hamur/i18n`; without them no entry is linked as a translation, and any locale is taken. */
  locales?: WrittenLocales
  /** The path visitors read a page of a locale at, `undefined` when they read none; default, the path as stored. */
  pageIn?(path: string, locale: string): Promise<string | undefined>
}

/** What a write needs of the mixed collections of the app. */
export interface MixedCollections {
  /** `cms.mixed.maxRows`: the rows one tenant may hold in one of them. */
  maxRows: number
  /** The file entries of `collection` when it is mixed, `undefined` for any other collection. */
  files(collection: string): Promise<readonly ContentEntry[] | undefined>
}

export type Dialect = Database["dialect"]
type Value = string | number | boolean | null | Date
export type Bind = (value: Value) => string
type Row = {
  version: number | string
  status: EntryStatus
  locale: string
  trashed_at: unknown
  hidden: number | string
  review: EntryReview | null
  published_at: unknown
  unpublish_at: unknown
}

/** The text of a fragment written into a statement where the text of it stands, its values bound there. */
export type Splice = (fragment: SqlFragment) => string

/** A statement written for the connection's dialect, every value bound. */
export const statement = (write: (bind: Bind, dialect: Dialect, splice: Splice) => string): SqlFragment =>
  createSqlFragment((dialect, first) => {
    const values: ReturnType<SqlFragment[typeof sqlFragment]>["values"] = []
    const splice: Splice = (fragment) => {
      const made = fragment[sqlFragment](dialect, first + values.length)
      values.push(...made.values)
      return made.text
    }
    const bind: Bind = (value) => {
      values.push(value)
      const index = first + values.length - 1
      return dialect === "postgres" ? `$${index}` : dialect === "sqlite" ? `?${index}` : "?"
    }
    return { text: write(bind, dialect, splice), values }
  })

/** A JSON column's value as the write binds it. */
const jsonText = (value: unknown): string | null =>
  value === undefined || value === null ? null : JSON.stringify(value)

/** A value bound for a JSON column. */
export const bindJson = (bind: Bind, dialect: Dialect, value: unknown): string => {
  const text = jsonText(value)
  if (text === null || dialect === "sqlite") return bind(text)
  return dialect === "postgres" ? `CAST(CAST(${bind(text)} AS text) AS jsonb)` : `CAST(${bind(text)} AS JSON)`
}

const ROW_COLUMNS = [
  "tenant_id",
  "id",
  "collection",
  "locale",
  "path",
  "status",
  "data",
  "body",
  "author",
  "version",
  "write_id",
  "published_at",
  "unpublish_at",
  "announced_version",
  "hidden",
  "trashed_at",
  "translation_of",
  "content_at",
  "review",
  "created_at",
  "updated_at",
]

/** A value in a select list, which postgres types only when it is cast. */
export const bindAs = (bind: Bind, dialect: Dialect, value: Value, type: "text" | "timestamptz"): string =>
  dialect === "postgres" ? `CAST(${bind(value)} AS ${type})` : bind(value)

/** The whole row of `cms_entries` as one JSON value, the `entry` of its revision. */
function rowJson(dialect: Dialect): string {
  const pairs = ROW_COLUMNS.map((column) =>
    dialect === "sqlite" && (column === "data" || column === "body")
      ? `'${column}', json(${column})`
      : `'${column}', ${column}`,
  )
  const fn = dialect === "postgres" ? "jsonb_build_object" : dialect === "mysql" ? "JSON_OBJECT" : "json_object"
  return `${fn}(${pairs.join(", ")})`
}

/** Statements 2 and 3 of a write: the revision and the audit row `auditId` of the row `writeId` wrote, selected from it; `detail` is what the action leaves unsaid. */
export function records(
  tenant: string,
  collection: string,
  id: string,
  writeId: string,
  action: string,
  user: string | null,
  now: Date,
  auditId: string = crypto.randomUUID(),
  detail?: Readonly<Record<string, unknown>>,
) {
  return [
    statement(
      (bind, dialect) =>
        `INSERT INTO cms_revisions (tenant_id, collection, entry_id, version, entry, author, created_at) SELECT tenant_id, collection, id, version, ${rowJson(dialect)}, ${bindAs(bind, dialect, user, "text")}, ${bindAs(bind, dialect, now, "timestamptz")} FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)} AND write_id = ${bind(writeId)}`,
    ),
    statement(
      (bind, dialect) =>
        `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, collection, entry_id, version${detail ? ", detail" : ""}) SELECT tenant_id, ${bindAs(bind, dialect, auditId, "text")}, ${bindAs(bind, dialect, now, "timestamptz")}, ${bindAs(bind, dialect, user, "text")}, ${bindAs(bind, dialect, action, "text")}, collection, id, version${detail ? `, ${bindJson(bind, dialect, detail)}` : ""} FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)} AND write_id = ${bind(writeId)}`,
    ),
  ]
}

const label = (collection: string, id: string) => `${collection}/${id}`

const versionOf = (value: number | string): number => Number(value)

/** What one write changes, what it requires of the row beside its version, and the refusal when the row does not meet it. */
interface Change {
  action: string
  /** The `detail` of the audit row. */
  detail?: Readonly<Record<string, unknown>> | undefined
  set(bind: Bind, dialect: Dialect): string
  where?: string | ((bind: Bind, dialect: Dialect) => string)
  /** The action of the sweep this write does with its own, which gets an audit row too, of no user. */
  owed?: string | undefined
  /** The paths a save that moves the entry takes it from. */
  left?: LeftPath[]
  /** The fields and the body the entry has after the write, whose media files its usage names; left out, the usage stays. */
  content?: unknown
  /** What the write does with the shared document of the body; left out, the body stays. */
  typing?: TypingWrite | undefined
  /** What the write does to the entries the plan counts, those neither in the trash nor hidden; left out, it changes none. */
  counts?: { by: 1 | -1; limit?: number | undefined; hides?: boolean }
  /** The message of the 409, or another refusal. */
  refused(row: Row, name: string): string | Error | Promise<string | Error>
}

/** The statement that counts the entry the write `writeId` changed, unless it was hidden before. */
const countEntry = (
  { tenant, collection, id, writeId }: { tenant: string; collection: string; id: string; writeId: string },
  { by, hides = false }: NonNullable<Change["counts"]>,
) =>
  statement(
    (bind) =>
      `UPDATE cms_usage SET value = value + ${by} WHERE tenant_id = ${bind(tenant)} AND metric = 'entries' AND EXISTS (SELECT 1 FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)} AND write_id = ${bind(writeId)} AND hidden = ${hides ? 1 : 0})`,
  )

/**
 * The paths a save that gives an entry the path `to` takes it from: `row`, its row's, and `file`, the one of its file entry, which is
 * read there while the row is not live. None for a save that keeps the path.
 */
function leftBy(
  locale: string | undefined,
  to: string | null | undefined,
  row: string | null | undefined,
  file?: string | null,
): LeftPath[] {
  if (to === undefined || to === (row ?? file)) return []
  return [
    ...(typeof row === "string" ? [{ path: row, locale: locale ?? "", heldBy: "row" as const }] : []),
    ...(typeof file === "string" && file !== to ? [{ path: file, locale: locale ?? "", heldBy: "file" as const }] : []),
  ]
}

/** The paths an entry leaves as visitors asked for them. */
async function leftPages({ pageIn }: Writer, left: readonly LeftPath[]): Promise<LeftPath[]> {
  if (!pageIn) return [...left]
  const pages = await Promise.all(left.map(async (from) => ({ ...from, path: await pageIn(from.path, from.locale) })))
  return pages.filter((from): from is LeftPath => from.path !== undefined)
}

/** The version of an entry, `0` without a row, as a file entry no one edited. */
export async function entryVersion(db: Database, tenant: string, collection: string, id: string): Promise<number> {
  const row = await readRow(db, tenant, collection, id)
  return row ? versionOf(row.version) : 0
}

/** What a change of an entry is decided on. */
export interface EntryState {
  version: number
  status: EntryStatus
  review: EntryReview | null
  publishedAt: Date | undefined
  unpublishAt: Date | undefined
  trashed: boolean
  /** Whether the row hides a file entry. */
  hidden: boolean
}

/** The state of an entry, `undefined` without a row. */
export async function entryState(
  db: Database,
  tenant: string,
  collection: string,
  id: string,
): Promise<EntryState | undefined> {
  const row = await readRow(db, tenant, collection, id)
  return (
    row && {
      version: versionOf(row.version),
      status: row.status,
      review: row.review ?? null,
      publishedAt: dateOf(row.published_at),
      unpublishAt: dateOf(row.unpublish_at),
      trashed: row.trashed_at !== null && row.trashed_at !== undefined,
      hidden: Number(row.hidden) === 1,
    }
  )
}

async function readRow(db: Database, tenant: string, collection: string, id: string): Promise<Row | undefined> {
  return db.first<Row>`SELECT version, status, locale, trashed_at, hidden, review, published_at, unpublish_at FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
}

/** The 409 of a write at the version `from` of an entry that is at `now`. */
export const changed = (from: number, now: number) =>
  createError({
    status: 409,
    message: `This entry changed since you opened it (version ${from}, now ${now}). Reload to see the changes.`,
  })

/** The refusal of a write that changed no row: the row is gone, another write moved its version, or its state refuses the change. */
async function refusal(
  db: Database,
  tenant: string,
  collection: string,
  id: string,
  version: number,
  refused: Change["refused"],
) {
  const row = await readRow(db, tenant, collection, id)
  const name = label(collection, id)
  if (!row) return createError({ status: 404, message: `${name} does not exist` })
  const now = versionOf(row.version)
  if (now !== version) return changed(version, now)
  const reason = await refused(row, name)
  return typeof reason === "string" ? createError({ status: 409, message: reason }) : reason
}

/** The 409 of a path another entry of the collection and locale holds, or `undefined`. It leaves out which: the user may not read it. */
async function pathTaken(db: Database, tenant: string, collection: string, locale: string, path: string, id: string) {
  const other =
    await db.first`SELECT id FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND locale = ${locale} AND path = ${path} AND id <> ${id}`
  return other ? createError({ status: 409, message: `${path} is the path of another entry` }) : undefined
}

const inTrash = (row: Row) => row.trashed_at !== null && row.trashed_at !== undefined

const trashed = (name: string) => `${name} is in the trash; restore it first`

/** `a draft or scheduled`, `a published, scheduled or archived`. */
function listOf(statuses: readonly EntryStatus[]): string {
  const words = statuses.length > 1 ? `${statuses.slice(0, -1).join(", ")} or ${statuses.at(-1)}` : statuses[0]!
  return `${/^[aeiou]/.test(words) ? "an" : "a"} ${words}`
}

/** The rule of a change that needs the entry out of the trash and in one of `statuses`. */
function statusRule(verb: string, statuses: readonly EntryStatus[]): Pick<Change, "refused"> & { where: string } {
  return {
    where: `trashed_at IS NULL AND status IN (${statuses.map((status) => `'${status}'`).join(", ")})`,
    refused: (row, name) =>
      inTrash(row) ? trashed(name) : `${name} is ${row.status}; ${verb} takes ${listOf(statuses)} entry`,
  }
}

/**
 * One write of an entry as one `db.batch`: the guarded `UPDATE` (its version and `write_id`), then the revision and the audit row
 * selected by `write_id`, so a write another one beat writes neither, then the redirects from the paths the entry leaves, under
 * the same condition. Resolves the new version; refuses with the 409 or 404 of `refusal`.
 */
async function commit(
  db: Database,
  tenant: string,
  collection: string,
  id: string,
  version: number,
  change: Change,
  user: string | null,
  now: Date,
): Promise<number> {
  const writeId = crypto.randomUUID()
  const { counts, owed, where } = change
  const room = (bind: Bind) =>
    counts?.limit === undefined ? "" : ` AND (hidden = 1 OR ${hasRoom(bind, tenant, "entries", counts.limit)})`
  const update = statement(
    (bind, dialect) =>
      `UPDATE cms_entries SET ${change.set(bind, dialect)}, updated_at = ${bind(now)}, version = version + 1, write_id = ${bind(writeId)} WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)} AND version = ${bind(version)}${where ? ` AND ${typeof where === "string" ? where : where(bind, dialect)}` : ""}${room(bind)}`,
  )
  // The log orders the rows of one moment by id: what the sweep owed comes before what the write did.
  const [owedId, auditId] = [crypto.randomUUID(), crypto.randomUUID()].toSorted()
  const [revision, audit] = records(tenant, collection, id, writeId, change.action, user, now, auditId, change.detail)
  const owing = owed === undefined ? [] : [records(tenant, collection, id, writeId, owed, null, now, owedId)[1]!]
  const redirects = (change.left ?? []).flatMap((left) => slugRedirect({ tenant, collection, id, writeId, now }, left))
  const usage = "content" in change ? usageOf(db.dialect, { tenant, collection, id, writeId }, change.content) : []
  const typing = change.typing ? typingSteps(db.dialect, { tenant, collection, id, writeId }, change.typing) : []
  const steps = [update, revision!, audit!, ...owing, ...redirects, ...usage, ...typing]
  const [, written] = counts
    ? (
        await countedBatch(
          db,
          {
            tenant,
            metric: "entries",
            limit: counts.limit,
            count: countEntry({ tenant, collection, id, writeId }, counts),
          },
          steps,
        )
      ).results
    : await db.batch(steps.map((step) => db.run`${step}`))
  if (written!.changes === 0) throw await refusal(db, tenant, collection, id, version, change.refused)
  return version + 1
}

/** Hands the committed write to `cms:announce`; a queue that refuses it is logged, and the sweep of `cms:due` announces it. */
export async function announced(writer: Pick<Writer, "announce">, announcement: Announcement): Promise<void> {
  const announce = writer.announce ?? ((payload) => enqueue("cms:announce" as TaskName, payload as never))
  try {
    await announce(announcement)
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(
        error,
        `cms: entry ${announcement.id} of ${announcement.tenant} was written but not announced; the next sweep announces it`,
      )
  }
}

async function write(writer: Writer, collection: string, id: string, version: number, change: Change): Promise<number> {
  const next = await commit(
    writer.db,
    writer.tenant,
    collection,
    id,
    version,
    change.left ? { ...change, left: await leftPages(writer, change.left) } : change,
    writer.user ?? null,
    writer.now ?? new Date(),
  )
  await announced(writer, { tenant: writer.tenant, collection, id, version: next })
  return next
}

/** The `path` of a write as a row holds it: no slash at its end, which `app.trailingSlash` alone adds. */
const storedPath = <P extends string | null | undefined>(path: P) =>
  typeof path === "string" ? withoutSlash(path) : path

export interface NewEntry {
  id?: string
  path?: string | null
  locale?: string
  /** An entry of the collection this one is a translation of, itself the source or any of its translations. */
  translationOf?: string
  data: Record<string, unknown>
  body?: unknown
}

/** A row `insertRow` adds: a new entry's, or the first of a file entry in a mixed collection. */
interface NewRow {
  id: string
  locale: string
  path: string | null
  data: Record<string, unknown>
  body?: unknown
  /** A hidden row is `published` from now, so the file entry it removes is gone at once, as a trashed entry is. */
  hidden?: boolean
  /** What visitors read of the entry, when the row holds only its changes from a file. */
  content?: unknown
  /** What the row does with the shared document of the body its file entry had. */
  typing?: TypingWrite | undefined
  /** The entry it is a translation of. */
  translationOf?: string
  /** When what it says was last changed; default now, `null` for a save that changes nothing a translation holds. */
  contentAt?: Date | null
  /** The conditions of its place beside the entries of other locales. */
  fits?: ReadonlyArray<(bind: Bind, dialect: Dialect) => string>
}

/** Whether `collection` is one the site made, whose row of `cms_collections` can go while an entry is added. */
const madeBySite = ({ app }: Writer, collection: string): boolean => app !== undefined && !app.includes(collection)

/**
 * The batch of an insert: an `INSERT` that does nothing on a taken id or path, in a collection of the site that is gone or past the limit of the plan, then its revision and audit row, counted unless it is hidden. Its version is 1,
 * or for the id of an entry deleted from the trash the one after the revisions kept of it, which stay until `cms:purge`. Resolves
 * the version, or why it changed nothing: `over`, the refusal of a site whose plan has no room, where no row holds the id or the path.
 */
async function insertRow(
  writer: Writer,
  collection: string,
  row: NewRow,
  action: string,
  left: LeftPath[] = [],
  detail?: Change["detail"],
): Promise<{ version?: number; over?: Error }> {
  const { db, tenant } = writer
  const user = writer.user ?? null
  const now = writer.now ?? new Date()
  const writeId = crypto.randomUUID()
  const limit = row.hidden ? undefined : await limitOf(db, tenant, writer.limits, "entries")
  const insert = statement((bind, dialect) => {
    const text = (value: string | null) => bindAs(bind, dialect, value, "text")
    const date = (value: Date) => bindAs(bind, dialect, value, "timestamptz")
    const kept = () =>
      `COALESCE((SELECT MAX(version) FROM cms_revisions WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND entry_id = ${bind(row.id)}), 0)`
    const values = [
      text(tenant),
      text(row.id),
      text(collection),
      text(row.locale),
      text(row.path),
      row.hidden ? "'published'" : "'draft'",
      bindJson(bind, dialect, row.data),
      bindJson(bind, dialect, row.body),
      text(user),
      `${kept()} + 1`,
      text(writeId),
      row.hidden ? date(now) : dialect === "postgres" ? "CAST(NULL AS timestamptz)" : "NULL",
      row.hidden ? "1" : "0",
      kept(),
      text(row.translationOf ?? null),
      bindAs(bind, dialect, row.contentAt === undefined ? now : row.contentAt, "timestamptz"),
      date(now),
      date(now),
    ]
    const conflict =
      dialect === "mysql" ? "ON DUPLICATE KEY UPDATE cms_entries.id = cms_entries.id" : "ON CONFLICT DO NOTHING"
    const lock = { sqlite: "", postgres: " FOR SHARE", mysql: " LOCK IN SHARE MODE" }[dialect]
    const conditions = [
      ...(madeBySite(writer, collection)
        ? [
            `EXISTS (SELECT 1 FROM cms_collections WHERE tenant_id = ${bind(tenant)} AND name = ${bind(collection)}${row.id === SINGLETON_ID ? "" : " AND singleton = 0"}${lock})`,
          ]
        : []),
      ...(limit === undefined ? [] : [hasRoom(bind, tenant, "entries", limit)]),
      ...(row.fits ?? []).map((fits) => fits(bind, dialect)),
    ]
    const rows = conditions.length
      ? `SELECT ${values.join(", ")} WHERE ${conditions.join(" AND ")}`
      : `VALUES (${values.join(", ")})`
    return `INSERT INTO cms_entries (tenant_id, id, collection, locale, path, status, data, body, author, version, write_id, published_at, hidden, announced_version, translation_of, content_at, created_at, updated_at) ${rows} ${conflict}`
  })
  const auditId = crypto.randomUUID()
  const [revision, audit] = records(tenant, collection, row.id, writeId, action, user, now, auditId, detail)
  const redirects = (await leftPages(writer, left)).flatMap((from) =>
    slugRedirect({ tenant, collection, id: row.id, writeId, now }, from),
  )
  const usage = row.hidden
    ? []
    : usageOf(db.dialect, { tenant, collection, id: row.id, writeId }, row.content ?? [row.data, row.body])
  const typing = row.typing ? typingSteps(db.dialect, { tenant, collection, id: row.id, writeId }, row.typing) : []
  const steps = [insert, revision!, audit!, ...redirects, ...usage, ...typing]
  const { results, isFull } = row.hidden
    ? { results: await db.batch(steps.map((step) => db.run`${step}`)), isFull: false }
    : await countedBatch(
        db,
        {
          tenant,
          metric: "entries",
          limit,
          count: countEntry({ tenant, collection, id: row.id, writeId }, { by: 1 }),
        },
        steps,
      )
  if (results[1]!.changes === 0) return isFull ? { over: overPlan(limit!, "entries") } : {}
  const created = await db.first<{
    version: number | string
  }>`SELECT version FROM cms_audit WHERE tenant_id = ${tenant} AND id = ${auditId}`
  return { version: versionOf(created!.version) }
}

/** `collection` when it is mixed: the file entry of `id`, when it has one, and the bound of its rows. */
async function mixedOf(
  writer: Writer,
  collection: string,
  id: string,
): Promise<{ file?: ContentEntry; maxRows: number } | undefined> {
  const files = writer.mixed ? await writer.mixed.files(collection) : undefined
  if (!files) return undefined
  const file = files.find((entry) => entry.id === id)
  return { ...(file ? { file } : {}), maxRows: writer.mixed!.maxRows }
}

/** The 409 of a first row of a file entry that was not inserted: another write added it first, or its path is taken. */
async function firstRowLost(
  db: Database,
  tenant: string,
  collection: string,
  id: string,
  locale: string,
  path: string | null,
  over: Error | undefined,
) {
  const row = await readRow(db, tenant, collection, id)
  if (row) return changed(0, versionOf(row.version))
  return (
    (path === null ? undefined : await pathTaken(db, tenant, collection, locale, path, id)) ??
    over ??
    createError({ status: 409, message: `${label(collection, id)} exists already` })
  )
}

/** Throws the 422 of a save that holds a document the CMS does not store, its issues in `data`; before every write of an entry. */
async function checkDocuments(
  { blocks = { list: [], schemas: {} }, form }: Writer,
  collection: string,
  id: string,
  { data, body }: Pick<EntryEdit, "data" | "body">,
  stored: { data: unknown; body: unknown } | undefined,
  earlier: () => unknown[] = () => [],
): Promise<void> {
  const refusal = await refuseDocuments(blocks, {
    entry: label(collection, id),
    form: form?.(collection),
    data,
    body,
    stored: async () => stored && { ...stored, body: [stored.body, ...earlier()] },
  })
  if (refusal) throw createError({ status: 422, message: refusal.message, data: { issues: refusal.issues } })
}

/** Why an entry has no place among those of other locales, or nothing when it has one. */
async function placeRefused(
  { db, tenant }: Writer,
  id: string,
  locale: string,
  place: TranslationPlace | undefined,
  plan: LocalePlan | undefined,
): Promise<Error | undefined> {
  const isHeld = async (condition: Parameters<typeof holds>[0]) => Boolean(await db.first`${holds(condition)}`)
  if (place && !(await isHeld((bind) => placeFree(bind, place, id))))
    return createError({
      status: 409,
      message: `${label(place.collection, place.root)} has an entry in ${locale || place.locales[0]} already`,
    })
  if (plan && !(await isHeld((bind, dialect) => localeFits(bind, dialect, { tenant, locale, ...plan }))))
    return overPlan(plan.limit, "locales")
  return undefined
}

interface LocalePlan {
  defaultLocale: string
  limit: number
}

/** How many locales the plan of the site allows; `undefined` for any number and without `@hamur/i18n`. */
async function localePlan({ db, tenant, limits, locales }: Writer): Promise<LocalePlan | undefined> {
  const limit = locales && (await limitOf(db, tenant, limits, "locales"))
  return limit === undefined ? undefined : { limit, defaultLocale: locales!.defaultLocale }
}

/** The 409 of a translation in an app without `@hamur/i18n`. */
export const TRANSLATIONS_NEED = "Translations need @hamur/i18n in the app"

/**
 * The place of a new translation of `source`: the group of the entry `source` itself is a translation of, or of `source`. Refuses a source
 * that does not exist or is in the trash, and a locale the source's own file has.
 */
async function placeBeside(
  writer: Writer,
  collection: string,
  source: string,
  locale: string,
): Promise<TranslationPlace> {
  const { db, tenant, locales } = writer
  if (!locales) throw createError({ status: 409, message: TRANSLATIONS_NEED })
  if (!locale)
    throw createError({
      status: 400,
      message: `a translation needs a locale: ${locales.list.map(({ code }) => code).join(", ")}`,
    })
  const row = await db.first<{
    translation_of: string | null
    trashed_at: unknown
    hidden: number | string
  }>`SELECT translation_of, trashed_at, hidden FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${source}`
  const name = label(collection, source)
  if (row && isSet(row.trashed_at)) throw createError({ status: 409, message: trashed(name) })
  const root = row?.translation_of ?? source
  const file = (await mixedOf(writer, collection, root))?.file as unknown as { locale?: string } | undefined
  if (row ? Number(row.hidden) === 1 : !file) throw createError({ status: 404, message: `${name} does not exist` })
  const place = { tenant, collection, root, locales: spellingsOf(locale, locales.defaultLocale) }
  if (file && place.locales.includes(file.locale ?? "") && !(await readRow(db, tenant, collection, root)))
    throw createError({ status: 409, message: `${label(collection, root)} has an entry in ${locale} already` })
  return place
}

/**
 * A new `draft`: `insertRow`, refused with 409 for a taken id or path, and with 422 for a document `checkDocuments` refuses. In a mixed
 * collection the id of a file entry is taken, and a row past `cms.mixed.maxRows` is refused with 403, as is an entry past the limit of the site's plan. A singleton holds one entry, `main`. In a collection the site deleted meanwhile it is 404.
 */
export async function createEntry(
  writer: Writer,
  collection: string,
  entry: NewEntry,
): Promise<{ id: string; version: number }> {
  const { db, tenant } = writer
  const singleton = await isSingleton(db, tenant, collection, writer.app)
  const id = entry.id ?? (singleton ? SINGLETON_ID : crypto.randomUUID())
  const oneEntry = () =>
    createError({
      status: 409,
      message: `${collection} is a singleton; its one entry is ${label(collection, SINGLETON_ID)}`,
    })
  if (singleton && id !== SINGLETON_ID) throw oneEntry()
  const locale = entry.locale ?? ""
  const { locales } = writer
  if (locales && locale !== "" && !locales.list.some(({ code }) => code === locale))
    throw createError({
      status: 400,
      message: `locale must be one of i18n.locales, ${locales.list.map(({ code }) => code).join(", ")} (got ${JSON.stringify(locale)})`,
    })
  const place =
    entry.translationOf !== undefined
      ? await placeBeside(writer, collection, entry.translationOf, locale)
      : locales && { tenant, collection, root: id, locales: spellingsOf(locale, locales.defaultLocale) }
  const isLinked = place !== undefined && place.root !== id
  const plan = await localePlan(writer)
  const path = storedPath(entry.path) ?? null
  const mixed = await mixedOf(writer, collection, id)
  if (mixed?.file) throw createError({ status: 409, message: `${label(collection, id)} exists already` })
  await checkDocuments(writer, collection, id, entry, undefined)
  assertEntryFits({ id, collection, locale, path, data: jsonText(entry.data), body: jsonText(entry.body) })
  if (mixed) await checkMixedRows(db, tenant, collection, id, mixed.maxRows)
  const inserted = await insertRow(
    writer,
    collection,
    {
      id,
      locale,
      path,
      data: entry.data,
      body: entry.body,
      ...(isLinked ? { translationOf: place.root } : {}),
      fits: [
        ...(place ? [(bind: Bind) => placeFree(bind, place, id)] : []),
        ...(isLinked ? [(bind: Bind) => hasNoTranslations(bind, place, id)] : []),
        ...(plan ? [(bind: Bind, dialect: Dialect) => localeFits(bind, dialect, { tenant, locale, ...plan })] : []),
      ],
    },
    "create",
  )
  const { version } = inserted
  if (version === undefined) {
    const taken =
      await db.first`SELECT id FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
    const exists = createError({ status: 409, message: `${label(collection, id)} exists already` })
    if (taken) throw exists
    if (isLinked && !(await db.first`${holds((bind) => hasNoTranslations(bind, place, id))}`))
      throw createError({
        status: 409,
        message: `${label(collection, id)} is the source of other translations; choose another id`,
      })
    const refused = await placeRefused(writer, id, locale, place, plan)
    if (refused) throw refused
    const other = path === null ? undefined : await pathTaken(db, tenant, collection, locale, path, id)
    if (other) throw other
    if (inserted.over) throw inserted.over
    if (!madeBySite(writer, collection)) throw exists
    throw (await isSingleton(db, tenant, collection, writer.app))
      ? oneEntry()
      : createError({ status: 404, message: `no collection ${JSON.stringify(collection)} on this site` })
  }
  await announced(writer, { tenant, collection, id, version })
  return { id, version }
}

export interface EntryEdit {
  version: number
  data?: Record<string, unknown>
  body?: unknown
  /** What was typed in the shared document of the body, in place of `body`. */
  typing?: SentTyping
  path?: string | null
  /** The version of the revision the save restores, whose blocks count as those the entry has. */
  revision?: number
}

/** The `detail` of the audit row of a save: the version it restores, and the other members whose changes it stores. */
const savedFrom = ({ revision }: EntryEdit, others: readonly string[] = []) =>
  revision === undefined && !others.length
    ? undefined
    : { ...(revision === undefined ? {} : { revision }), ...(others.length ? { with: others } : {}) }

/** `edit` with the body that what was typed gives, and what the save does with the shared document, read once the body passed its checks. */
async function withTyping(
  { db, tenant, user }: Writer,
  collection: string,
  id: string,
  edit: EntryEdit,
  stored: { version: number; body: unknown },
): Promise<{
  edit: EntryEdit
  others: string[]
  typing(): Promise<TypingWrite | undefined>
  earlier?: () => unknown[]
}> {
  const entry = { tenant, collection, id }
  const { typing: sent, ...rest } = edit
  if (!sent) {
    const typing = async () => (edit.body === undefined ? undefined : mergedSave(db, entry, stored, edit.body))
    return { edit, others: [], typing }
  }
  const { body, write, others, earlier } = await typedSave(db, entry, stored, sent, user)
  return { edit: { ...rest, ...(body === undefined ? {} : { body }) }, others, typing: async () => write, earlier }
}

type StoredRow = {
  version: number | string
  data: unknown
  body: unknown
  path: string | null
  locale: string
  hidden: number | string | boolean
}

const parsed = (value: unknown) => (typeof value === "string" ? JSON.parse(value) : value)

/** A JSON column as read back: its text on SQLite, the value itself elsewhere, a string among them. */
export const readJson = (dialect: Dialect, value: unknown) => (dialect === "sqlite" ? parsed(value) : value)

const dateOf = (value: unknown): Date | undefined => {
  const at = iso(value)
  return at === null ? undefined : new Date(at)
}

/** A date column as read back: a `Date` on postgres and mysql, ISO text on SQLite. */
export function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null
  return (value instanceof Date ? value : new Date(String(value))).toISOString()
}

function mixedRowOf(dialect: Dialect, id: string, stored: StoredRow): MixedRow {
  return {
    id,
    ...(typeof stored.path === "string" ? { path: stored.path } : {}),
    ...(stored.locale ? { locale: stored.locale } : {}),
    data: readJson(dialect, stored.data) as Record<string, unknown>,
    ...(stored.body === null || stored.body === undefined ? {} : { body: readJson(dialect, stored.body) }),
    hidden: Number(stored.hidden) === 1,
  }
}

/**
 * A save of a file entry of a mixed collection: its row holds what the edit changes from the file, and the file's hash, so the
 * state it answers carries no note. `edit.data` is the whole form: a field of the entry it leaves out is dropped. Until its first save inserts the row
 * the entry is at version 0; a deleted one is a 404.
 */
async function editFileEntry(
  writer: Writer,
  collection: string,
  id: string,
  save: EntryEdit,
  file: ContentEntry,
  maxRows: number,
): Promise<{ version: number; state: MixedState }> {
  const { db, tenant } = writer
  const stored =
    await db.first<StoredRow>`SELECT version, data, body, path, locale, hidden FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
  const current = stored ? mixedRowOf(db.dialect, id, stored) : undefined
  if (current?.hidden) throw createError({ status: 404, message: `${label(collection, id)} does not exist` })
  const now = stored ? versionOf(stored.version) : 0
  if (now !== save.version) throw changed(save.version, now)
  const entry = current ? mergeRows(collection, [file], [current])[0]! : file
  const { body: before } = entry as { body?: unknown }
  const { edit, others, typing, earlier } = await withTyping(writer, collection, id, save, {
    version: now,
    body: before,
  })
  await checkDocuments(
    writer,
    collection,
    id,
    edit,
    edit.revision === undefined ? { data: entry, body: before } : { data: edit.data, body: edit.body },
    earlier,
  )
  // A row without a body leaves the file's in place, so a body that was cleared is stored as an empty document.
  const isCleared = edit.body === null && (file as { body?: unknown }).body !== undefined
  const edited = {
    ...(edit.data === undefined ? entry : { ...derivedFields(entry), ...edit.data }),
    ...(edit.body === undefined ? {} : { body: isCleared ? ["root", {}] : edit.body }),
    ...(typeof edit.path === "string" ? { path: edit.path } : {}),
  } as ContentEntry & { path?: string }
  if (edit.revision !== undefined && edit.path === null) delete edited.path
  const row: MixedWrite = await editedRow(file, edited)
  const { path: filePath } = file as { path?: string }
  const locale = stored?.locale ?? row.locale ?? ""
  const path = row.path ?? null
  assertEntryFits({ id, collection, locale, path, data: jsonText(row.data), body: jsonText(row.body) })
  const state = async () => (await mixedState(file, { id, ...row }))!
  const changesContent = !same({ ...edited, path: null }, { ...entry, path: null })
  const typed = await typing()
  if (!stored) {
    await checkMixedRows(db, tenant, collection, id, maxRows)
    const plan = await localePlan(writer)
    const inserted = await insertRow(
      writer,
      collection,
      {
        id,
        locale,
        path,
        data: row.data,
        body: row.body,
        content: edited,
        typing: typed,
        ...(changesContent ? {} : { contentAt: null }),
        fits: plan ? [(bind, dialect) => localeFits(bind, dialect, { tenant, locale, ...plan })] : [],
      },
      "update",
      leftBy(locale, path ?? filePath, null, filePath),
      savedFrom(edit, others),
    )
    const { version } = inserted
    if (version === undefined) {
      const over = inserted.over ?? (await placeRefused(writer, id, locale, undefined, plan))
      throw await firstRowLost(db, tenant, collection, id, locale, path, over)
    }
    await announced(writer, { tenant, collection, id, version })
    return { version, state: await state() }
  }
  const change: Change = {
    action: "update",
    detail: savedFrom(edit, others),
    typing: typed,
    set: (bind, dialect) =>
      `data = ${bindJson(bind, dialect, row.data)}, body = ${bindJson(bind, dialect, row.body)}, path = ${bind(path)}, hidden = 0${changesContent ? `, content_at = ${bind(writer.now ?? new Date())}` : ""}`,
    left: leftBy(locale, path ?? filePath, stored.path ?? filePath, filePath),
    content: edited,
    where: "trashed_at IS NULL",
    refused: (_row, name) => trashed(name),
  }
  try {
    return { version: await write(writer, collection, id, edit.version, change), state: await state() }
  } catch (error) {
    if (path === null || (error as { status?: number }).status !== undefined) throw error
    throw (await pathTaken(db, tenant, collection, locale, path, id)) ?? error
  }
}

/**
 * A save: the given `data`, `body` and `path` of an entry out of the trash, in any status. In a mixed collection a file entry's is
 * `editFileEntry`, and the answer carries the entry's state in the admin.
 */
export async function updateEntry(
  writer: Writer,
  collection: string,
  id: string,
  save: EntryEdit,
): Promise<{ version: number; state?: MixedState }> {
  const { db, tenant } = writer
  const sent = save.path === undefined ? save : { ...save, path: storedPath(save.path) }
  const mixed = await mixedOf(writer, collection, id)
  if (mixed?.file) return editFileEntry(writer, collection, id, sent, mixed.file, mixed.maxRows)
  const stored = await db.first<{
    version: number | string
    data: unknown
    body: unknown
    path: string | null
    locale: string
    translation_of: string | null
  }>`SELECT version, data, body, path, locale, translation_of FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
  const now = stored ? versionOf(stored.version) : sent.version
  if (now !== sent.version) throw changed(sent.version, now)
  const {
    edit,
    others,
    typing: typed,
    earlier,
  } = stored
    ? await withTyping(writer, collection, id, sent, { version: now, body: readJson(db.dialect, stored.body) })
    : { edit: sent, others: [], typing: undefined, earlier: undefined }
  await checkDocuments(
    writer,
    collection,
    id,
    edit,
    edit.revision === undefined
      ? stored && { data: readJson(db.dialect, stored.data), body: readJson(db.dialect, stored.body) }
      : { data: edit.data, body: edit.body },
    earlier,
  )
  if (stored) {
    assertEntryFits({
      id,
      collection,
      locale: stored.locale,
      path: edit.path === undefined ? stored.path : edit.path,
      data: jsonText(edit.data ?? readJson(db.dialect, stored.data)),
      body: jsonText(edit.body === undefined ? readJson(db.dialect, stored.body) : edit.body),
    })
  }
  const typing = await typed?.()
  // A save of a translation says it follows its source again, whatever it changed.
  const changesContent =
    stored !== undefined &&
    (isSet(stored.translation_of) ||
      (edit.data !== undefined && !same(edit.data, readJson(db.dialect, stored.data))) ||
      (edit.body !== undefined && !same(edit.body ?? null, readJson(db.dialect, stored.body) ?? null)))
  const change: Change = {
    action: "update",
    detail: savedFrom(edit, others),
    typing,
    set: (bind, dialect) =>
      [
        ...(edit.data === undefined ? [] : [`data = ${bindJson(bind, dialect, edit.data)}`]),
        ...(edit.body === undefined ? [] : [`body = ${bindJson(bind, dialect, edit.body)}`]),
        ...(edit.path === undefined ? [] : [`path = ${bind(edit.path)}`]),
        ...(changesContent ? [`content_at = ${bind(writer.now ?? new Date())}`] : []),
      ].join(", ") || "status = status",
    left: leftBy(stored?.locale, edit.path, stored?.path),
    ...(stored && (edit.data !== undefined || edit.body !== undefined)
      ? {
          content: [
            edit.data ?? readJson(db.dialect, stored.data),
            edit.body === undefined ? readJson(db.dialect, stored.body) : edit.body,
          ],
        }
      : {}),
    where: "trashed_at IS NULL",
    refused: (_row, name) => trashed(name),
  }
  try {
    const version = await write(writer, collection, id, edit.version, change)
    if (!mixed) return { version }
    return { version, state: (await mixedState(undefined, { id, data: {}, hidden: false }))! }
  } catch (error) {
    if (!stored || typeof edit.path !== "string" || (error as { status?: number }).status !== undefined) throw error
    throw (await pathTaken(db, tenant, collection, stored.locale, edit.path, id)) ?? error
  }
}

export interface EntryPublish {
  version: number
  /** A time after `now` schedules the entry: `scheduled` until `cms:due` moves it. */
  at?: Date
  /** When it stops being read: its `unpublish_at`. */
  until?: Date | null
  /** Whether it answers a review that was asked, which the audit row says. */
  approves?: boolean
}

/** The 400 of an end `until` that is not later than the publish time `from`, or is past. */
export function refuseEnd(until: Date, from: Date, now: Date): void {
  const after = from > now ? `at, ${from.toISOString()}` : "now"
  if (until <= now || until <= from)
    throw createError({ status: 400, message: `until must be later than ${after} (got ${until.toISOString()})` })
}

/**
 * A `draft` entry to `published` from `at` (default now), or a `draft` or `scheduled` one to `scheduled` when `at` is later than
 * now; only `cms:due` moves a `scheduled` entry to `published`. A review of it is over.
 */
export async function publishEntry(
  writer: Writer,
  collection: string,
  id: string,
  { version, at, until, approves = false }: EntryPublish,
): Promise<{ version: number; status: EntryStatus }> {
  const now = writer.now ?? new Date()
  const from = at ?? now
  const status: EntryStatus = from.getTime() > now.getTime() ? "scheduled" : "published"
  const change: Change = {
    action: status === "scheduled" ? "schedule" : "publish",
    ...(approves ? { detail: { review: "approved" } } : {}),
    set: (bind) =>
      `status = '${status}', published_at = ${bind(from)}, unpublish_at = ${bind(until ?? null)}, review = NULL`,
    ...(status === "scheduled" ? statusRule("schedule", ["draft", "scheduled"]) : statusRule("publish", ["draft"])),
  }
  return { version: await write({ ...writer, now }, collection, id, version, change), status }
}

/** New dates of an entry; one left out stays. */
export interface EntryDates {
  version: number
  /** The publish time of a scheduled entry. */
  at?: Date
  /** The `unpublish_at`; `null` for no end. */
  until?: Date | null
  /** What the one who moves them may do with the entry, for what a new end does beside; everything when left out. */
  may?: { publish: boolean; unpublish: boolean }
}

/**
 * Moves the dates of a `scheduled` or `published` entry. The publish time moves only while it is ahead; a `scheduled` entry whose time
 * has come is public already, so the write publishes it too, in place of the sweep. The write itself judges what `may` leaves out, at its
 * own time: any new end of an entry whose end has passed publishes it, and a date on one visitors read takes it down.
 */
export async function rescheduleEntry(
  writer: Writer,
  collection: string,
  id: string,
  { version, at, until, may = { publish: true, unpublish: true } }: EntryDates,
): Promise<{ version: number; status: EntryStatus }> {
  const { db, tenant } = writer
  const rule = statusRule("a move of its dates", ["scheduled", "published"])
  const stored = await db.first<{
    status: EntryStatus
    published_at: unknown
    unpublish_at: unknown
  }>`${statement((bind) => `SELECT status, published_at, unpublish_at FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)} AND version = ${bind(version)} AND hidden = 0 AND ${rule.where}`)}`
  const now = writer.now ?? new Date()
  let status: EntryStatus = stored?.status ?? "published"
  if (stored) {
    const from = dateOf(stored.published_at) ?? now
    if (from <= now) status = "published"
    if (at && status === "published")
      throw createError({
        status: 409,
        message: `${label(collection, id)} is public since ${from.toISOString()}; only its end moves`,
      })
    if (at && at <= now)
      throw createError({ status: 400, message: `at must be later than now (got ${at.toISOString()})` })
    const end = until === undefined ? at && dateOf(stored.unpublish_at) : until
    if (end) refuseEnd(end, at ?? from, now)
  }
  const change: Change = {
    action: "reschedule",
    owed: stored?.status === "scheduled" && status === "published" ? "publish" : undefined,
    detail: {
      ...(at ? { at: at.toISOString() } : {}),
      ...(until === undefined ? {} : { until: until?.toISOString() ?? null }),
    },
    set: (bind) =>
      [
        `status = '${status}'`,
        ...(at ? [`published_at = ${bind(at)}`] : []),
        ...(until === undefined ? [] : [`unpublish_at = ${bind(until)}`]),
      ].join(", "),
    where: (bind) =>
      [
        `hidden = 0 AND ${rule.where}`,
        ...(until === undefined || may.publish ? [] : [`(unpublish_at IS NULL OR unpublish_at > ${bind(now)})`]),
        ...(!until || may.unpublish ? [] : [`(published_at > ${bind(now)} OR unpublish_at <= ${bind(now)})`]),
      ].join(" AND "),
    refused: (row, name) => {
      if (Number(row.hidden) === 1) return createError({ status: 404, message: `${name} does not exist` })
      const isMovable = !inTrash(row) && (row.status === "scheduled" || row.status === "published")
      return isMovable ? createError({ status: 403 }) : rule.refused(row, name)
    },
  }
  return { version: await write({ ...writer, now }, collection, id, version, change), status }
}

/** A `draft` that waits for an editor, or one that waits sent back with the `note` of the editor. */
export async function reviewEntry(
  writer: Writer,
  collection: string,
  id: string,
  { version, ...asked }: { version: number } & ({ review: "requested" } | { review: "changes"; note: string }),
): Promise<{ version: number; review: EntryReview }> {
  const { review } = asked
  const draft = statusRule("a review", ["draft"])
  const change: Change = {
    action: review === "requested" ? "review" : "changes",
    ...(asked.review === "changes" ? { detail: { note: asked.note } } : {}),
    set: () => `review = '${review}'`,
    where: `${draft.where} AND ${review === "requested" ? "(review IS NULL OR review = 'changes')" : "review = 'requested'"}`,
    refused: (row, name) => {
      if (inTrash(row) || row.status !== "draft") return draft.refused(row, name)
      return review === "requested" ? `${name} waits for a review already` : `${name} does not wait for a review`
    },
  }
  return { version: await write(writer, collection, id, version, change), review }
}

/** A `published`, `scheduled` or `archived` entry back to `draft`. */
export async function unpublishEntry(
  writer: Writer,
  collection: string,
  id: string,
  { version }: { version: number },
): Promise<{ version: number; status: EntryStatus }> {
  const change: Change = {
    action: "unpublish",
    set: () => "status = 'draft'",
    ...statusRule("unpublish", ["published", "scheduled", "archived"]),
  }
  return { version: await write(writer, collection, id, version, change), status: "draft" }
}

/** A `published` entry to `archived`. */
export async function archiveEntry(
  writer: Writer,
  collection: string,
  id: string,
  { version }: { version: number },
): Promise<{ version: number; status: EntryStatus }> {
  const change: Change = {
    action: "archive",
    set: () => "status = 'archived'",
    ...statusRule("archive", ["published"]),
  }
  return { version: await write(writer, collection, id, version, change), status: "archived" }
}

/**
 * The delete of a file entry of a mixed collection: its hidden row, `published` from now so the entry is gone at once, as a trashed
 * one is; the file is never touched. Until its first write inserts the row the entry is at version 0.
 */
async function hideFileEntry(
  writer: Writer,
  collection: string,
  id: string,
  version: number,
  file: ContentEntry,
  maxRows: number,
): Promise<{ version: number }> {
  const { db, tenant } = writer
  const now = writer.now ?? new Date()
  const row = await hiddenRow(file)
  const locale = row.locale ?? ""
  const path = row.path ?? null
  const stored = await readRow(db, tenant, collection, id)
  if (!stored) {
    if (version !== 0) throw changed(version, 0)
    await checkMixedRows(db, tenant, collection, id, maxRows)
    const { version: next } = await insertRow(
      { ...writer, now },
      collection,
      { id, locale, path, data: row.data, hidden: true, typing: {} },
      "hide",
    )
    if (next === undefined) throw await firstRowLost(db, tenant, collection, id, locale, path, undefined)
    await announced(writer, { tenant, collection, id, version: next })
    return { version: next }
  }
  const change: Change = {
    action: "hide",
    set: (bind, dialect) =>
      `data = ${bindJson(bind, dialect, row.data)}, body = NULL, path = ${bind(path)}, hidden = 1, status = 'published', published_at = ${bind(now)}, unpublish_at = NULL`,
    content: undefined,
    typing: {},
    ...(Number(stored.hidden) === 1 ? {} : { counts: { by: -1 as const, hides: true } }),
    where: "trashed_at IS NULL",
    refused: (_row, name) => trashed(name),
  }
  return { version: await write({ ...writer, now }, collection, id, version, change) }
}

/** An entry to the trash, in any status: `trashed_at` hides it everywhere. A file entry of a mixed collection is `hideFileEntry`. */
export async function trashEntry(
  writer: Writer,
  collection: string,
  id: string,
  { version }: { version: number },
): Promise<{ version: number }> {
  const mixed = await mixedOf(writer, collection, id)
  if (mixed?.file) return hideFileEntry(writer, collection, id, version, mixed.file, mixed.maxRows)
  const now = writer.now ?? new Date()
  const change: Change = {
    action: "trash",
    set: (bind) => `trashed_at = ${bind(now)}`,
    counts: { by: -1 },
    where: "trashed_at IS NULL",
    refused: (_row, name) => `${name} is in the trash already`,
  }
  return { version: await write({ ...writer, now }, collection, id, version, change) }
}

/** An entry out of the trash, in the status it had. In a mixed collection one more row past `cms.mixed.maxRows` is refused with 403, and so is one past the limit of the site's plan. */
export async function restoreEntry(
  writer: Writer,
  collection: string,
  id: string,
  { version }: { version: number },
): Promise<{ version: number; status: EntryStatus }> {
  const { db, tenant, mixed } = writer
  const row = await readRow(db, tenant, collection, id)
  if (mixed && row && inTrash(row) && versionOf(row.version) === version && (await mixed.files(collection)))
    await checkMixedRows(db, tenant, collection, id, mixed.maxRows)
  const limit = await limitOf(db, tenant, writer.limits, "entries")
  const linked = await db.first<{
    translation_of: string | null
  }>`SELECT translation_of FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
  const locale = row?.locale ?? ""
  const place: TranslationPlace = {
    tenant,
    collection,
    root: linked?.translation_of ?? id,
    locales: spellingsOf(locale, writer.locales?.defaultLocale),
  }
  const plan = await localePlan(writer)
  const change: Change = {
    action: "restore",
    set: () => "trashed_at = NULL",
    counts: { by: 1, limit },
    where: (bind, dialect) =>
      [
        "trashed_at IS NOT NULL",
        placeFree(bind, place, id),
        ...(plan ? [localeFits(bind, dialect, { tenant, locale, ...plan })] : []),
      ].join(" AND "),
    refused: async (current, name) => {
      if (!inTrash(current)) return `${name} is not in the trash`
      const refused = await placeRefused(writer, id, locale, place, plan)
      return refused ?? (limit === undefined ? `${name} was not restored; try again` : overPlan(limit, "entries"))
    },
  }
  return { version: await write(writer, collection, id, version, change), status: row!.status }
}

/**
 * Deletes an entry from the trash: its audit row and its row in `cms_deletes`, which keeps the delete for the sweep until it is
 * announced, then its comments and the row; its revisions stay until `cms:purge` removes them `cms.retentionDays` later.
 */
export async function deleteEntry(
  writer: Writer,
  collection: string,
  id: string,
  { version }: { version: number },
): Promise<void> {
  const { db, tenant } = writer
  const user = writer.user ?? null
  const now = writer.now ?? new Date()
  const guard = (bind: Bind) =>
    `tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)} AND version = ${bind(version)} AND trashed_at IS NOT NULL`
  // Postgres reads an INSERT ... SELECT from the snapshot its statement started with: unlocked, a restore that commits before the DELETE leaves a delete audited and the entry live.
  const lock = statement((bind) => `SELECT id FROM cms_entries WHERE ${guard(bind)} FOR UPDATE`)
  // Another instance's clock may be ahead: a delete dated before the last write would leave its revision out of what `cms:purge` removes.
  const deletedAt = (bind: Bind, dialect: Dialect) => {
    const time = () => bindAs(bind, dialect, now, "timestamptz")
    return `CASE WHEN updated_at > ${time()} THEN updated_at ELSE ${time()} END`
  }
  const audit = statement(
    (bind, dialect) =>
      `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, collection, entry_id, version) SELECT tenant_id, ${bindAs(bind, dialect, crypto.randomUUID(), "text")}, ${deletedAt(bind, dialect)}, ${bindAs(bind, dialect, user, "text")}, 'delete', collection, id, version FROM cms_entries WHERE ${guard(bind)}`,
  )
  const pending = statement(
    (bind) =>
      `INSERT INTO cms_deletes (tenant_id, collection, entry_id, version, announced_version) SELECT tenant_id, collection, id, version, announced_version FROM cms_entries WHERE ${guard(bind)}`,
  )
  const comments = statement(
    (bind) =>
      `DELETE FROM cms_comments WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND entry_id = ${bind(id)} AND EXISTS (SELECT 1 FROM cms_entries WHERE ${guard(bind)})`,
  )
  const remove = statement((bind) => `DELETE FROM cms_entries WHERE ${guard(bind)}`)
  const typing = dropTyping({ tenant, collection, id }, guard)
  const usage = dropUsage(tenant, collection, id)
  const steps = [audit, pending, comments, typing, remove, usage].map((step) => db.run`${step}`)
  const written = await db.batch(db.dialect === "sqlite" ? steps : [db.run`${lock}`, ...steps])
  if (written.at(-2)!.changes === 0)
    throw await refusal(
      db,
      tenant,
      collection,
      id,
      version,
      (_row, name) => `${name} is not in the trash; trash it first`,
    )
  await announced(writer, { tenant, collection, id, version })
}

/**
 * Drops the edit of a file entry in a mixed collection, so the file is read again: its row goes to the trash and then for good in one
 * batch, which leaves a revision, an audit row and the row of `cms_deletes` that tells its announce, and, when the edit had moved the
 * entry, the redirect from the path it leaves.
 */
export async function dropEdit(
  writer: Writer,
  collection: string,
  id: string,
  { version }: { version: number },
): Promise<void> {
  const { db, tenant } = writer
  const name = label(collection, id)
  const file = (await mixedOf(writer, collection, id))?.file
  if (!file) throw createError({ status: 409, message: `${name} is not from a file, so it has no edit to drop` })
  const stored = await db.first<{
    path: string | null
    locale: string
    updated_at: unknown
  }>`SELECT path, locale, updated_at FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
  if (!stored) throw createError({ status: 409, message: `${name} has no edit to drop` })
  const now = new Date(Math.max((writer.now ?? new Date()).getTime(), timeOf(stored.updated_at)))
  const writeId = crypto.randomUUID()
  const auditId = crypto.randomUUID()
  const own = (bind: Bind) => `tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)}`
  const written = (bind: Bind) => `${own(bind)} AND write_id = ${bind(writeId)}`
  const { path } = file as { path?: string }
  const left = await leftPages(writer, leftBy(stored.locale, path, stored.path, path))
  const steps = [
    statement(
      (bind) =>
        `UPDATE cms_entries SET updated_at = ${bind(now)}, version = version + 1, write_id = ${bind(writeId)} WHERE ${own(bind)} AND version = ${bind(version)} AND trashed_at IS NULL AND hidden = 0`,
    ),
    ...left.flatMap((left) => slugRedirect({ tenant, collection, id, writeId, now }, left)),
    statement((bind) => `UPDATE cms_entries SET trashed_at = ${bind(now)} WHERE ${written(bind)}`),
    ...records(tenant, collection, id, writeId, "delete", writer.user ?? null, now, auditId, { edit: true }),
    statement(
      (bind) =>
        `INSERT INTO cms_deletes (tenant_id, collection, entry_id, version, announced_version) SELECT tenant_id, collection, id, version, announced_version FROM cms_entries WHERE ${written(bind)}`,
    ),
    dropTyping({ tenant, collection, id }, written),
    statement((bind) => `DELETE FROM cms_entries WHERE ${written(bind)}`),
    dropUsage(tenant, collection, id),
  ]
  const count = statement(
    (bind) =>
      `UPDATE cms_usage SET value = value - 1 WHERE tenant_id = ${bind(tenant)} AND metric = 'entries' AND EXISTS (SELECT 1 FROM cms_audit WHERE tenant_id = ${bind(tenant)} AND id = ${bind(auditId)})`,
  )
  const limit = await limitOf(db, tenant, writer.limits, "entries")
  const { results } = await countedBatch(db, { tenant, metric: "entries", limit, count }, steps)
  if (results[0]!.changes === 0)
    throw await refusal(db, tenant, collection, id, version, (row) =>
      inTrash(row) ? trashed(name) : createError({ status: 404, message: `${name} does not exist` }),
    )
  await announced(writer, { tenant, collection, id, version: version + 1 })
}

interface Revision {
  version: number
  entry: Record<string, unknown>
  /** When it was written. */
  at: number
  /** Whether the end its `unpublish_at` made was announced. */
  ended: boolean
}

/** A time as a dialect reads it back, from a column or from the JSON of a revision. */
export function timeOf(value: unknown): number {
  if (value instanceof Date) return value.getTime()
  const text = String(value)
  // MySQL writes a datetime into JSON as `YYYY-MM-DD hh:mm:ss.ffffff`, without a zone; it is stored in UTC.
  return Date.parse(/^\d{4}-\d\d-\d\d \d/.test(text) ? `${text.replace(" ", "T")}Z` : text)
}

const isSet = (value: unknown) => value !== null && value !== undefined

const isHidden = (entry: Record<string, unknown>) => Number(entry.hidden) === 1

/** The file entry of an id, where the app has one. */
type FileFields = Record<string, unknown> | undefined

/** The app's file entry of this id, which visitors read where they do not read the row. */
const fileOf = async (
  files: MixedCollections["files"] | undefined,
  { collection, id }: Pick<Announcement, "collection" | "id">,
): Promise<FileFields> => ((await files?.(collection)) ?? []).find((file) => file.id === id) as unknown as FileFields

/** Whether the read gate passes the row of a revision at `at`, hidden or not. */
function passesGate(entry: Record<string, unknown>, at: number): boolean {
  return (
    (entry.status === "published" || entry.status === "scheduled") &&
    !isSet(entry.trashed_at) &&
    isSet(entry.published_at) &&
    timeOf(entry.published_at) <= at &&
    (!isSet(entry.unpublish_at) || timeOf(entry.unpublish_at) > at)
  )
}

/** What visitors read of an entry: its row or the file entry under it, and the address they read it at. */
interface Seen {
  by: "row" | "file"
  path: string | null
}

const pathIn = (entry: Record<string, unknown>) => (typeof entry.path === "string" ? entry.path : null)

/** What visitors read at `at`: the row, the file entry under a row the gate holds back or where there is none, or nothing. */
function seenOf(entry: Record<string, unknown> | undefined, file: FileFields, at: number): Seen | undefined {
  const own: Seen | undefined = file && { by: "file", path: pathIn(file) }
  if (!entry || !passesGate(entry, at)) return own
  return isHidden(entry) ? undefined : { by: "row", path: pathIn(entry) ?? own?.path ?? null }
}

/** What visitors read of an entry from the write of its revision to `last`, in order: each change comes at a time the row names. */
function seenUntil({ entry, at }: Revision, file: FileFields, last: number): Seen[] {
  const changes = [entry.published_at, entry.unpublish_at].filter(isSet).map(timeOf)
  const times = [at, ...changes].filter((time) => time >= at && time < last).toSorted((a, b) => a - b)
  return [...times, last].flatMap((time) => seenOf(entry, file, time) ?? [])
}

type EntryEventName = "cms.published" | "cms.unpublished"

/** An event, the entry's addresses and the time it names, the same whenever it is announced. */
type EntryEvent = { name: EntryEventName; path: string | null; previousPaths: string[]; at: string }

/** The addresses among `paths` other than `path`, each once. */
const pathsBut = (path: string | null, paths: ReadonlyArray<string | null>): string[] =>
  [...new Set(paths)].filter((one) => one !== null && one !== path) as string[]

const isoOf = (value: unknown) => new Date(timeOf(value)).toISOString()

/** The event of an entry visitors read as `now`, or no more, after they read it as `seen`. */
function eventAfter(now: Seen | undefined, seen: readonly Seen[], at: string): EntryEvent {
  const path = (now ?? seen.at(-1))?.path ?? null
  const previousPaths = pathsBut(
    path,
    seen.map((one) => one.path),
  )
  return { name: now ? "cms.published" : "cms.unpublished", path, previousPaths, at }
}

/**
 * The app event of the write of `version`, decided by its revision and the one before it at the moment of that write, so a late
 * announce of an older version emits what that write did: `cms.published` when visitors read the entry the write left and either
 * read its row or now read something else, `cms.unpublished` when the write took from them an entry they read; none for a write that
 * leaves what visitors read as it was, unless they read its row. `file` is the file entry of its id. The event names the address
 * visitors read the entry at, or last read it at, and those they read it at since the write before.
 */
function entryEvent(revisions: readonly Revision[], version: number, file: FileFields): EntryEvent | undefined {
  const revisionOf = (at: number) => revisions.find((row) => row.version === at)
  const written = revisionOf(version)
  if (!written) return undefined
  const time = written.at
  const now = seenOf(written.entry, file, time)
  const before = revisionOf(version - 1)
  const was = seenOf(before?.entry, file, time)
  if (now?.by !== "row" && now?.by === was?.by) return undefined
  const seen = before ? seenUntil(before, file, time) : was ? [was] : []
  return eventAfter(now, seen, new Date(time).toISOString())
}

/**
 * Whether the `unpublish_at` of a revision has passed by `time` and took something from visitors: they read its row, or a hidden one hid
 * the file entry, between its write and that time. One that was public between two sweeps counts, one never public does not.
 */
function endedBy({ entry, at }: Revision, file: FileFields, time: number): boolean {
  const { published_at: from, unpublish_at: until } = entry
  if (!isSet(from) || !isSet(until) || timeOf(until) > time || (isHidden(entry) && !file)) return false
  return passesGate(entry, Math.max(at, timeOf(from)))
}

/** The event of an entry whose `unpublish_at` passed: the file entry under its row is public again, or nothing is. */
function expiryEvent(revision: Revision, file: FileFields): EntryEvent {
  const until = timeOf(revision.entry.unpublish_at)
  return eventAfter(
    seenOf(revision.entry, file, until),
    seenUntil(revision, file, until - 1),
    new Date(until).toISOString(),
  )
}

/** The webhook body of a delete from the trash, at the time of its audit row; none when visitors read the file entry under the row. */
async function deletedBody(
  db: Database,
  { tenant, collection, id, version }: Announcement,
  file: FileFields,
): Promise<EntryWebhook | undefined> {
  if (file) return undefined
  const audit = await db.first<{
    at: unknown
  }>`SELECT at FROM cms_audit WHERE tenant_id = ${tenant} AND action = 'delete' AND collection = ${collection} AND entry_id = ${id} AND version = ${version} ORDER BY at DESC LIMIT 1`
  if (!audit) return undefined
  const revision = await db.first<{
    entry: unknown
  }>`SELECT entry FROM cms_revisions WHERE tenant_id = ${tenant} AND collection = ${collection} AND entry_id = ${id} AND version = ${version}`
  const entry = (revision && readJson(db.dialect, revision.entry)) as Record<string, unknown> | undefined
  return {
    type: "cms.deleted",
    site: tenant,
    collection,
    id,
    version,
    path: entry ? pathIn(entry) : null,
    previousPaths: [],
    at: isoOf(audit.at),
  }
}

/** The events of an entry to announce, in order. */
interface Told {
  events: EntryWebhook[]
  /** The versions whose passed `unpublish_at` is among them. */
  ended: number[]
}

/**
 * The events of the writes of an entry after `from` up to `to`, in order, then, with `expired`, that of its passed `unpublish_at`. A
 * version that was public and whose `unpublish_at` passed before the next write has that end told before the write, which found nothing
 * left to end. An end is told once: a version written after it, past its own `unpublish_at`, was never public and has none. `ends`
 * are the ends as a failed announce told them, whose body stays when the app's files have changed since.
 */
async function eventsOf(
  db: Database,
  { tenant, collection, id }: EntryKey,
  {
    from,
    to,
    expired,
    file,
    ends = [],
  }: { from: number; to: number; expired: boolean; file: FileFields; ends?: readonly EntryWebhook[] },
): Promise<Told> {
  const events: EntryWebhook[] = []
  const ended: number[] = []
  if (to <= from && !expired) return { events, ended }
  const rows = await db.sql<{
    version: number | string
    entry: unknown
    created_at: unknown
    end_announced: number | string
  }>`SELECT version, entry, created_at, end_announced FROM cms_revisions WHERE tenant_id = ${tenant} AND collection = ${collection} AND entry_id = ${id} AND version >= ${Math.min(from, to)} AND version <= ${to}`
  const revisions = rows.map(({ version, entry, created_at, end_announced }): Revision => ({
    version: versionOf(version),
    entry: readJson(db.dialect, entry) as Record<string, unknown>,
    at: timeOf(created_at),
    ended: Number(end_announced) === 1,
  }))
  const add = (version: number, event: EntryEvent | undefined) => {
    if (!event) return
    const { name: type, path, previousPaths, at } = event
    events.push({ type, site: tenant, collection, id, version, path, previousPaths, at })
  }
  const end = (revision: Revision | undefined, time: number) => {
    if (!revision || revision.ended) return
    const first = ends.find(({ version }) => version === revision.version)
    if (first) events.push(first)
    else if (endedBy(revision, file, time)) add(revision.version, expiryEvent(revision, file))
    else return
    ended.push(revision.version)
  }
  const revisionOf = (version: number) => revisions.find((revision) => revision.version === version)
  for (let version = from + 1; version <= to; version++) {
    const written = revisionOf(version)
    if (written) end(revisionOf(version - 1), written.at)
    add(version, entryEvent(revisions, version, file))
  }
  if (expired) end(revisionOf(to), Infinity)
  return { events, ended }
}

/** Asks for a new search index of a collection a write changed: `cms:search` for one of `cms.search.collections`. */
export type AskSearch = (tenant: string, collection: string) => Promise<void>

/** What `cms:due` does for the search indexes: asks for those of the entries it announces and of failed asks, then sweeps them all. */
export interface SearchSweep {
  ask: AskSearch
  sweep(options: { until: number; log: NonNullable<Sweep["log"]> }): Promise<void>
}

const notAsked = (tenant: string, collection: string) =>
  `cms: the search index of ${JSON.stringify(collection)} for site ${JSON.stringify(tenant)} could not be asked for; the next sweep asks again`

/** The statement that keeps a failed ask in `cms_search_asks` until one succeeds. */
const unasked = (tenant: string, collection: string) =>
  statement((bind, dialect) => {
    const conflict =
      dialect === "mysql"
        ? "ON DUPLICATE KEY UPDATE write_id = VALUES(write_id)"
        : "ON CONFLICT (tenant_id, collection) DO UPDATE SET write_id = excluded.write_id"
    return `INSERT INTO cms_search_asks (tenant_id, collection, write_id) VALUES (${bind(tenant)}, ${bind(collection)}, ${bind(crypto.randomUUID())}) ${conflict}`
  })

/** Asks again for each row of `cms_search_asks` until the time `until`, and deletes it once asked, unless a later ask failed meanwhile. */
async function askAgain(db: Database, ask: AskSearch, until: number, log: NonNullable<Sweep["log"]>): Promise<void> {
  if (Date.now() >= until) return
  const rows = await db.sql<{
    tenant_id: string
    collection: string
    write_id: string
  }>`SELECT tenant_id, collection, write_id FROM cms_search_asks`
  for (const { tenant_id: tenant, collection, write_id } of rows) {
    if (Date.now() >= until) return
    try {
      await ask(tenant, collection)
      await db.run`DELETE FROM cms_search_asks WHERE tenant_id = ${tenant} AND collection = ${collection} AND write_id = ${write_id}`
    } catch (error) {
      log.error(error, notAsked(tenant, collection))
    }
  }
}

/** What an announce found of an entry: its row's `announced` version, none without a row, and its deletes not announced yet. */
interface Unannounced {
  version: number
  expired: boolean
  announced: number | undefined
  deletes: Array<{ version: number; announced: number }>
}

type Life = { status: EntryStatus; trashed_at: unknown; unpublish_at: unknown }

/** Whether the `unpublish_at` of an entry has passed, in a status and a place where visitors would read it before. */
const hasEnded = ({ status, trashed_at, unpublish_at }: Life) =>
  (status === "published" || status === "scheduled") &&
  !isSet(trashed_at) &&
  isSet(unpublish_at) &&
  timeOf(unpublish_at) <= Date.now()

/** What is left to announce up to the version of an announcement. An `expired` one that was written again since is taken as it is now. */
async function unannounced(
  db: Database,
  { tenant, collection, id, version }: Announcement,
  { expired, late }: { expired: boolean; late: boolean },
): Promise<Unannounced | undefined> {
  const row = await db.first<
    Life & { version: number | string; announced_version: number | string }
  >`SELECT announced_version, version, status, trashed_at, unpublish_at FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
  const moved = expired && row !== undefined && versionOf(row.version) !== version
  const to = moved ? versionOf(row.version) : version
  const ended = row !== undefined && expired && (!moved || hasEnded(row))
  const deletes = await db.sql<{
    version: number | string
    announced_version: number | string
  }>`SELECT version, announced_version FROM cms_deletes WHERE tenant_id = ${tenant} AND collection = ${collection} AND entry_id = ${id} AND version <= ${to} ORDER BY version`
  const announced = row && versionOf(row.announced_version)
  if (!deletes.length && !ended && !late && announced !== undefined && announced >= to) return undefined
  return {
    version: to,
    expired: ended,
    announced,
    deletes: deletes.map((one) => ({ version: versionOf(one.version), announced: versionOf(one.announced_version) })),
  }
}

/** The webhook bodies of what is left to announce, oldest first. */
async function bodiesOf(
  db: Database,
  entry: EntryKey,
  { version, expired, announced, deletes }: Unannounced,
  file: FileFields,
  ends: readonly EntryWebhook[],
): Promise<Told> {
  const events: EntryWebhook[] = []
  const ended: number[] = []
  for (const { version: to, announced: from } of deletes) {
    const told = await eventsOf(db, entry, { from, to, expired: false, file, ends })
    const body = await deletedBody(db, { ...entry, version: to }, file)
    events.push(...told.events, ...(body ? [body] : []))
    ended.push(...told.ended)
  }
  if (announced !== undefined) {
    const told = await eventsOf(db, entry, { from: announced, to: version, expired, file, ends })
    events.push(...told.events)
    ended.push(...told.ended)
  }
  return { events, ended }
}

/** The events of the passed `unpublish_at` of the revisions `versions`, of those not told yet. */
async function expiriesOf(
  db: Database,
  entry: EntryKey,
  versions: readonly number[],
  file: FileFields,
  ends: readonly EntryWebhook[] = [],
): Promise<Told> {
  const told = await Promise.all(
    versions.map((version) => eventsOf(db, entry, { from: version, to: version, expired: true, file, ends })),
  )
  return { events: told.flatMap(({ events }) => events), ended: told.flatMap(({ ended }) => ended) }
}

/** Whether a write of the entry after `version` has an event, which the listeners got or will get. */
async function hasLaterEvent(db: Database, entry: EntryKey, version: number, file: FileFields): Promise<boolean> {
  const { tenant, collection, id } = entry
  const last = await db.first<{
    version: number | string | null
  }>`SELECT MAX(version) AS version FROM cms_revisions WHERE tenant_id = ${tenant} AND collection = ${collection} AND entry_id = ${id}`
  const to = versionOf(last?.version ?? version)
  const { events } = await eventsOf(db, entry, { from: version, to, expired: false, file })
  return events.some((event) => event.version > version)
}

/** An event that was kept; `row`, as its first try claimed it, for the announce that made the row and emits it. */
interface Kept {
  row?: Retry
}

/**
 * Keeps `event` for the listeners and marks the version and the ends of the versions `ended`, as one batch that writes nothing when
 * another announce marked the entry since it was read: a later event is then out, or kept in the row, so an older one must not follow
 * it. Resolves nothing in that case. An event in the row is an older one: the new one takes its place, with waits and 24 hours of its
 * own. The listeners get no event of `earlier` and none that was in the row, so the kept one lists their addresses too.
 */
async function keepAndMark(
  db: Database,
  entry: EntryKey,
  { version, announced, deletes }: Unannounced,
  {
    event,
    earlier,
    ended,
  }: { event: EntryWebhook | undefined; earlier: readonly EntryWebhook[]; ended: readonly number[] },
): Promise<Kept | undefined> {
  const { tenant, collection, id } = entry
  const key = await listenersId(entry)
  const there = event && (await keptRow(db, key))?.body
  const replaced = there === undefined ? [] : [(JSON.parse(there) as { event: EntryWebhook }).event]
  const text =
    event &&
    keptBody({
      ...event,
      previousPaths: pathsBut(event.path, [
        // an event kept before it had the field
        ...[...replaced, ...earlier].flatMap(({ path, previousPaths = [] }) => [...previousPaths, path]),
        ...event.previousPaths,
      ]),
    })
  const ofEntry = (bind: Bind, at: number) =>
    `tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)} AND announced_version = ${bind(at)}`
  const lastDelete = deletes.at(-1)?.version
  const ofDeletes = (bind: Bind, to: number) =>
    `tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND entry_id = ${bind(id)} AND version <= ${bind(to)}`
  const entryAt = (bind: Bind, at: number | undefined) =>
    at === undefined
      ? [
          `NOT EXISTS (SELECT 1 FROM cms_entries WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND id = ${bind(id)})`,
        ]
      : [`EXISTS (SELECT 1 FROM cms_entries WHERE ${ofEntry(bind, at)})`]
  const pending = (bind: Bind) =>
    lastDelete === undefined
      ? []
      : [`(SELECT COUNT(*) FROM cms_deletes WHERE ${ofDeletes(bind, lastDelete)}) = ${deletes.length}`]
  // the versions are written out: D1 binds at most 100 values, and an entry may owe more ends
  const ofEnded = (bind: Bind, told: 0 | 1) =>
    `tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND entry_id = ${bind(id)} AND version IN (${ended.join(", ")}) AND end_announced = ${told}`
  // telling an end moves no version, so that of another announce shows only here
  const endsOpen = (bind: Bind) =>
    ended.length ? [`NOT EXISTS (SELECT 1 FROM cms_revisions WHERE ${ofEnded(bind, 1)})`] : []
  const textKept = (bind: Bind) =>
    text === undefined
      ? []
      : [
          `EXISTS (SELECT 1 FROM cms_retries WHERE tenant_id = ${bind(key.tenant)} AND id = ${bind(key.id)} AND body = ${bind(text)})`,
        ]
  const asRead = (bind: Bind) => [...entryAt(bind, announced), ...pending(bind), ...endsOpen(bind)].join(" AND ")

  const locks =
    db.dialect === "sqlite"
      ? []
      : [
          ...(announced === undefined
            ? []
            : [statement((bind) => `SELECT id FROM cms_entries WHERE ${ofEntry(bind, announced)} FOR UPDATE`)]),
          ...(lastDelete === undefined
            ? []
            : [statement((bind) => `SELECT version FROM cms_deletes WHERE ${ofDeletes(bind, lastDelete)} FOR UPDATE`)]),
        ]
  const keep =
    text === undefined || text === there
      ? []
      : there === undefined
        ? [insertRetry(key, "listeners", text, asRead)]
        : [
            statement((bind) => {
              const now = new Date()
              const next = new Date(now.getTime() + retryWait(1).ms)
              return `UPDATE cms_retries SET body = ${bind(text)}, attempts = 0, next_at = ${bind(next)}, created_at = ${bind(now)} WHERE tenant_id = ${bind(key.tenant)} AND id = ${bind(key.id)} AND body = ${bind(there)} AND ${asRead(bind)}`
            }),
          ]
  const moves = announced !== undefined && announced < version
  const mark = moves
    ? [
        statement(
          (bind) =>
            `UPDATE cms_entries SET announced_version = ${bind(version)} WHERE ${[ofEntry(bind, announced), ...pending(bind), ...endsOpen(bind), ...textKept(bind)].join(" AND ")}`,
        ),
      ]
    : []
  const remove =
    lastDelete === undefined
      ? []
      : [
          statement(
            (bind) =>
              `DELETE FROM cms_deletes WHERE ${[ofDeletes(bind, lastDelete), ...entryAt(bind, moves ? version : announced), ...endsOpen(bind), ...textKept(bind)].join(" AND ")}`,
          ),
        ]
  const end = ended.length
    ? [
        statement(
          (bind) =>
            `UPDATE cms_revisions SET end_announced = 1 WHERE ${[ofEnded(bind, 0), ...entryAt(bind, moves ? version : announced), ...textKept(bind)].join(" AND ")}`,
        ),
      ]
    : []
  if (!mark.length && !remove.length && !end.length) return {}
  const steps = [...locks, ...keep, ...mark, ...remove, ...end]
  const written = await db.batch(steps.map((step) => db.run`${step}`))
  // the first statement after the kept event proves the whole batch
  if (!written[locks.length + keep.length]!.changes) return undefined
  if (text === undefined || there !== undefined) return {}
  return {
    row: { tenant_id: key.tenant, id: key.id, what: "listeners", body: text, attempts: 1, created_at: new Date() },
  }
}

/**
 * The body of `cms:announce`: revalidates the entry's tags, asks for its collection's search index and gives the event of each write
 * after `announced_version` up to the version (`entryEvent`) to the webhooks, and `cms.deleted` for a delete from the trash; then it
 * keeps the newest of them for the app's listeners, marks the version, posts the rebuild hook and emits it. A deleted entry has no row to
 * mark: its row in `cms_deletes` keeps the `announced_version` the row had, is announced the same way from it, and goes, as does one an
 * announce of a later version covers. `expired`, for an entry whose `unpublish_at` has passed, announces it even when its version is
 * announced; `late` are the versions whose passed `unpublish_at` an announce that failed did not tell, which the webhooks get, and the
 * listeners where no later write has an event, and `ends` the events of those and of `expired` as that announce told them.
 *
 * Only the tags and the database fail an announce. A search ask, a webhook, a rebuild and a listener that fail are kept before the
 * version is marked, in `cms_search_asks`, `cms_retries` and the storage key `cms:rebuild`, and the sweep tries each of them alone.
 * An announce another one overtook starts over from what that one left, so no event follows a later one of its entry.
 * `files` gives the file entries a row may be over. `marked` runs before the first listener, which may never settle; `listeners` runs
 * them.
 */
export async function announceEntry(
  db: Database,
  announcement: Announcement,
  {
    expired = false,
    late = [],
    ends = [],
    files,
    search,
    webhooks,
    rebuild,
    listeners = (emit) => emit(),
    log,
    marked,
  }: {
    expired?: boolean
    late?: readonly number[]
    ends?: readonly EntryWebhook[]
    log?: Sweep["log"]
    marked?: (() => Promise<void>) | undefined
  } & Pick<Sweep, "files" | "search" | "webhooks" | "rebuild" | "listeners"> = {},
): Promise<void> {
  const logger = () => log ?? useLogger().child({ name: "cms" })
  const { tenant, collection, id } = announcement
  const entry = { tenant, collection, id }
  const as = { expired, late: late.length > 0 }
  let owed = await unannounced(db, announcement, as)
  if (!owed) return
  const settings = (await isSingleton(db, tenant, collection)) ? [settingsTag(tenant)] : []
  await revalidateTag([...entryTags(tenant, collection, id), ...settings], { mode: "expire" })
  try {
    await search?.(tenant, collection)
  } catch (error) {
    await db.run`${unasked(tenant, collection)}`
    logger().error(error, notAsked(tenant, collection))
  }
  const file = await fileOf(files, entry)
  const sent = new Set<string>()
  let asked = false
  let kept: Kept | undefined
  while (owed && !kept) {
    const past = await expiriesOf(db, entry, late, file, ends)
    const own = await bodiesOf(db, entry, owed, file, ends)
    const told = [...own.events, ...past.events].toSorted((a, b) => a.version - b.version)
    for (const body of told) {
      const text = JSON.stringify(body)
      if (!sent.has(text)) await webhooks?.(body)
      sent.add(text)
    }
    const events = told.filter(({ type }) => type !== "cms.deleted")
    if (events.length && !asked) {
      await rebuild?.ask()
      asked = true
    }
    const newest = events.at(-1)
    const overtaken =
      newest !== undefined && past.events.includes(newest) && (await hasLaterEvent(db, entry, newest.version, file))
    kept = await keepAndMark(db, entry, owed, {
      event: overtaken ? undefined : newest,
      earlier: events.slice(0, -1),
      ended: [...new Set([...own.ended, ...past.ended])],
    })
    if (!kept) owed = await unannounced(db, announcement, as)
  }
  if (asked) await rebuild?.post?.()
  if (!kept?.row) return
  await marked?.()
  const { row } = kept
  await listeners(async () => {
    const failure = await emitFirst(db, row)
    if (failure) logger().error(failure.error, listenerFailed(failure, waitOf(failure.row)))
  })
}

/**
 * Where the announces of expired entries resume: after every entry whose `unpublish_at` is before `at`, and of those at `at`, after
 * `entry` in the order of tenant, collection and id, or after all of them without `entry`.
 */
export interface SweepCursor {
  at: Date
  entry?: { tenant: string; collection: string; id: string }
}

export interface Sweep {
  now?: Date
  /** Where the last sweep left the announces of expired entries. Default: every entry past its `unpublish_at`. */
  since?: SweepCursor
  /** Whether the lock's lease still holds; the sweep stops before the first step after it does not. */
  holds?(): boolean
  /** Default `announceEntry` on `db`. */
  announce?(
    announcement: Announcement,
    expired: boolean,
    marked?: () => Promise<void>,
    late?: readonly number[],
    ends?: readonly EntryWebhook[],
  ): Promise<void>
  /** Runs the listeners of an event the default `announce` kept; default: until they are done. */
  listeners?: RunListeners | undefined
  /** Keeps where the next sweep resumes, before the listeners of an expired entry run. */
  keepCursor?: ((cursor: SweepCursor) => Promise<void>) | undefined
  /** Which file entries the default `announce` finds under the rows of a mixed collection. */
  files?: MixedCollections["files"] | undefined
  /** What the default `announce` hands the collection of each entry to. */
  search?: AskSearch | undefined
  /** What the default `announce` hands each event to. */
  webhooks?: SendWebhooks | undefined
  /** What the default `announce`, and the announce of a menu, asks for the rebuild of a static site. Without `post` the caller posts it. */
  rebuild?: AskRebuild | undefined
  log?: { error(message: string): void; error(error: unknown, message: string): void }
}

type Log = NonNullable<Sweep["log"]>

const announcer = (db: Database, sweep: Sweep, log: Log): NonNullable<Sweep["announce"]> =>
  sweep.announce ??
  ((announcement, expired, marked, late, ends) =>
    announceEntry(db, announcement, {
      ...(late ? { late } : {}),
      ...(ends ? { ends } : {}),
      listeners: sweep.listeners,
      expired,
      files: sweep.files,
      search: sweep.search,
      webhooks: sweep.webhooks,
      rebuild: sweep.rebuild,
      log,
      marked,
    }))

const notAnnounced = ({ tenant, collection, id }: EntryKey, wait: string) =>
  `cms: ${collection}/${id} of site ${tenant} could not be announced; cms:due tries again in ${wait}`

type Due = { tenant_id: string; id: string; collection: string; version: number | string }

/** Runs `emit`, the emission of a kept event, or leaves the event in its row for a later sweep. */
type RunListeners = (emit: () => Promise<void>) => Promise<void>

/**
 * Waits for the listeners of one part of a sweep, at most `wait` ms for an event and not past `until`. One that is not done by then goes
 * on apart from the sweep, with its event in the row, and the events after it are left to a later sweep: their listeners may be as slow.
 * `keep` gets that one, which still has to delete its row.
 */
function listenersWithin(until: number, wait: number, keep?: KeepOpen): RunListeners {
  let held = false
  return async (emit) => {
    if (held || Date.now() >= until) return
    const { promise: over, resolve } = Promise.withResolvers<boolean>()
    const timer = setTimeout(() => resolve(true), Math.max(0, Math.min(wait, until - Date.now())))
    const done = emit().then(() => false)
    try {
      held = await Promise.race([done, over])
    } finally {
      clearTimeout(timer)
    }
    if (!held) return
    // after the wait nobody else sees its rejection; the row is still there
    done.catch(() => {})
    keep?.(done)
  }
}

/**
 * The `body` of a row that keeps a failed announce; `expired`, the versions whose passed `unpublish_at` it did not tell, and `ends`
 * their events, which some webhooks may have got: a retry sends the same body, also from a build with other files.
 */
interface OwedAnnounce {
  collection: string
  id: string
  expired?: number[]
  ends?: EntryWebhook[]
}

/** Keeps that the announce of an entry failed, and with `expired` that the passed `unpublish_at` of that version is not told. */
async function keepAnnounce(
  db: Database,
  { tenant, collection, id, version }: Announcement,
  expired: boolean,
  files: MixedCollections["files"] | undefined,
): Promise<void> {
  const entry = { tenant, collection, id }
  const endOf = async () => (await expiriesOf(db, entry, [version], await fileOf(files, entry))).events
  // files that cannot be read failed the announce before it told anything
  const end = expired ? await endOf().catch(() => []) : []
  const key = { tenant, id: await retryId("announce", collection, id) }
  await keepRetry(
    db,
    key,
    "announce",
    JSON.stringify({
      collection,
      id,
      ...(expired ? { expired: [version], ends: end } : {}),
    } satisfies OwedAnnounce),
  )
  while (expired) {
    const row = await keptRow(db, key)
    const owed = row && (JSON.parse(row.body) as OwedAnnounce)
    if (!owed || owed.expired?.includes(version)) return
    const next = JSON.stringify({
      ...owed,
      expired: [...(owed.expired ?? []), version],
      ends: [...(owed.ends ?? []), ...end],
    } satisfies OwedAnnounce)
    const { changes } =
      await db.run`UPDATE cms_retries SET body = ${next} WHERE tenant_id = ${tenant} AND id = ${key.id} AND body = ${row.body}`
    if (changes) return
  }
}

/** A condition on a row of `cms_entries`: its site takes writes. */
const OF_WRITABLE_SITE =
  "NOT EXISTS (SELECT 1 FROM cms_tenants t WHERE t.id = cms_entries.tenant_id AND t.status IN ('suspended', 'deleting'))"

/** The entries past their `unpublish_at` at `now` and after `since`, in the order of the cursor. */
const pastUnpublish = (now: Date, since: SweepCursor | undefined) =>
  statement((bind) => {
    const until = bind(now)
    const after =
      since === undefined
        ? ""
        : since.entry === undefined
          ? ` AND unpublish_at > ${bind(since.at)}`
          : ` AND (unpublish_at > ${bind(since.at)} OR (unpublish_at = ${bind(since.at)} AND (tenant_id, collection, id) > (${bind(since.entry.tenant)}, ${bind(since.entry.collection)}, ${bind(since.entry.id)})))`
    return `SELECT tenant_id, id, collection, version, unpublish_at FROM cms_entries WHERE status IN ('published', 'scheduled') AND trashed_at IS NULL AND unpublish_at <= ${until}${after} ORDER BY unpublish_at, tenant_id, collection, id`
  })

/** The publish of a `scheduled` entry whose time has come. */
const DUE_PUBLISH: Change = {
  action: "publish",
  set: () => "status = 'published'",
  where: `status = 'scheduled' AND trashed_at IS NULL AND ${OF_WRITABLE_SITE}`,
  refused: () => "",
}

/**
 * The body of `cms:due`, over every tenant: each `scheduled` entry whose `published_at` has come to `published` through the write
 * batch, so an edit at the same time wins or loses as a whole; an announce of each entry whose `unpublish_at` passed after `since`,
 * which the read gate already hides; then `cms:announce` for every entry whose `announced_version` is behind its `version`, for
 * every delete in `cms_deletes`, for every menu write in `cms_menu_writes` and for every media change in `cms_media_writes`. Each query
 * and each step waits for `holds`. An announce that fails is kept in `cms_retries` for `retryEntries` and stops no other; until it
 * succeeds the sweep leaves its entry out. Resolves the `since` of the next sweep: `{ at: now }` once every expired entry is
 * announced or kept, else the last one before the cutoff or before a failure the database did not keep, which ends the sweep.
 */
export async function sweepDue(db: Database, sweep: Sweep = {}): Promise<SweepCursor | undefined> {
  const now = sweep.now ?? new Date()
  const holds = sweep.holds ?? (() => true)
  const log = sweep.log ?? useLogger().child({ name: "cms" })
  const announce = announcer(db, sweep, log)
  const announcementOf = (row: Due): Announcement => ({
    tenant: row.tenant_id,
    collection: row.collection,
    id: row.id,
    version: versionOf(row.version),
  })
  if (!holds()) return sweep.since
  const common = sharedOf(db)
  /** `OF_WRITABLE_SITE` for a site whose rows are beside no `cms_tenants` row. */
  const isWritable = async (tenant: string) =>
    common === db ||
    !(await common.first`SELECT id FROM cms_tenants WHERE id = ${tenant} AND status IN ('suspended', 'deleting')`)
  const due =
    await db.sql<Due>`${statement((bind) => `SELECT tenant_id, id, collection, version FROM cms_entries WHERE status = 'scheduled' AND published_at <= ${bind(now)} AND trashed_at IS NULL AND ${OF_WRITABLE_SITE}`)}`
  for (const row of due) {
    if (!holds()) return sweep.since
    try {
      if (!(await isWritable(row.tenant_id))) continue
      await commit(db, row.tenant_id, row.collection, row.id, versionOf(row.version), DUE_PUBLISH, null, now)
    } catch (error) {
      if ((error as { status?: number }).status !== 409 && (error as { status?: number }).status !== 404)
        log.error(error, `cms: entry ${row.id} of ${row.tenant_id} could not be published by the sweep`)
    }
  }
  if (!holds()) return sweep.since
  const nameOf = ({ tenant, collection, id }: EntryKey) => JSON.stringify([tenant, collection, id])
  const kept = await db.sql<{
    tenant_id: string
    body: string
  }>`SELECT tenant_id, body FROM cms_retries WHERE what = 'announce'`
  const waiting = new Set(
    kept.map(({ tenant_id: tenant, body }) => nameOf({ ...(JSON.parse(body) as Omit<EntryKey, "tenant">), tenant })),
  )
  /** Announces an entry that has no failed announce waiting; `false` when it failed and that could not be kept. */
  const step = async (row: Due, isExpired: boolean, marked?: () => Promise<void>): Promise<boolean> => {
    const announcement = announcementOf(row)
    const { tenant, collection, id } = announcement
    const keep = async (): Promise<boolean> => {
      try {
        await keepAnnounce(db, announcement, isExpired, sweep.files)
        return true
      } catch (lost) {
        log.error(
          lost,
          `cms: the sweep stopped at ${collection}/${id} of site ${tenant}, whose failure could not be kept`,
        )
        return false
      }
    }
    if (waiting.has(nameOf(announcement))) return !isExpired || keep()
    try {
      await announce(announcement, isExpired, marked)
    } catch (error) {
      if (!(await keep())) return false
      waiting.add(nameOf(announcement))
      log.error(error, notAnnounced(announcement, retryWait(1).text))
    }
    return true
  }
  if (!holds()) return sweep.since
  const expired = await db.sql<Due & { unpublish_at: string | Date }>`${pastUnpublish(now, sweep.since)}`
  let cursor = sweep.since
  for (const row of expired) {
    if (!holds()) return cursor
    const after = {
      at: new Date(row.unpublish_at),
      entry: { tenant: row.tenant_id, collection: row.collection, id: row.id },
    }
    if (!(await step(row, true, () => sweep.keepCursor?.(after) ?? Promise.resolve()))) return cursor
    cursor = after
  }
  const next = { at: now }
  const unannounced = [
    () => db.sql<Due>`SELECT tenant_id, collection, id, version FROM cms_entries WHERE announced_version < version`,
    () => db.sql<Due>`SELECT tenant_id, collection, entry_id AS id, version FROM cms_deletes`,
  ]
  for (const query of unannounced) {
    if (!holds()) return next
    for (const row of await query()) {
      if (!holds()) return next
      if (!(await step(row, false))) return next
    }
  }
  if (!holds()) return next
  const menus = await db.sql<{
    tenant_id: string
    write_id: string
  }>`SELECT tenant_id, write_id FROM cms_menu_writes`
  for (const row of menus) {
    if (!holds()) return next
    try {
      await announceMenus(db, { tenant: row.tenant_id, menus: row.write_id }, sweep.rebuild)
    } catch (error) {
      log.error(error, `cms: the menus of ${row.tenant_id} could not be announced`)
    }
  }
  if (!holds()) return next
  const media = await db.sql<{
    tenant_id: string
    write_id: string
  }>`SELECT tenant_id, write_id FROM cms_media_writes`
  for (const row of media) {
    if (!holds()) return next
    try {
      await announceMedia(db, { tenant: row.tenant_id, media: row.write_id }, sweep.rebuild)
    } catch (error) {
      log.error(error, `cms: the media library of ${row.tenant_id} could not be announced`)
    }
  }
  return next
}

/** Emits the event a row keeps, which is given up when it fails 24 hours after it was kept. */
async function retryListeners(db: Database, due: Retry, log: Log): Promise<void> {
  const claimed = await claimRetry(db, due)
  const failure = claimed && (await emitKept(db, claimed))
  if (!failure) return
  const { error, event, row } = failure
  if (Date.now() - timeOf(row.created_at) < RETRY_FOR) log.error(error, listenerFailed(failure, waitOf(row)))
  else if (await dropKept(db, row))
    log.error(
      error,
      `cms: gave up on the listeners for ${event.collection}/${event.id} of site ${event.site} after 24 hours; ${event.type} of version ${event.version} was not emitted`,
    )
}

/** Announces an entry whose announce failed, as it is now. A version that is not announced leaves stale pages, so this has no end. */
async function retryAnnounce(
  db: Database,
  row: Retry,
  entry: EntryKey,
  announce: NonNullable<Sweep["announce"]>,
  log: Log,
): Promise<void> {
  const { tenant, collection, id } = entry
  const claimed = await claimRetry(db, row)
  if (!claimed) return
  try {
    const now = await db.first<
      Life & { version: number | string }
    >`SELECT version, status, trashed_at, unpublish_at FROM cms_entries WHERE tenant_id = ${tenant} AND collection = ${collection} AND id = ${id}`
    const last =
      now ??
      (await db.first<{
        version: number | string
      }>`SELECT version FROM cms_deletes WHERE tenant_id = ${tenant} AND collection = ${collection} AND entry_id = ${id} ORDER BY version DESC LIMIT 1`)
    const { expired = [], ends = [] } = JSON.parse(row.body) as OwedAnnounce
    const ended = now !== undefined && hasEnded(now)
    const version = last ? versionOf(last.version) : Math.max(...expired)
    const late = expired.filter((one) => !ended || one !== version)
    if (last || late.length) await announce({ ...entry, version }, ended, undefined, late, ends)
    await dropKept(db, row)
  } catch (error) {
    log.error(error, notAnnounced(entry, waitOf(claimed)))
  }
}

/** Announces a collection whose change of readers was not announced. Until it is, caches may hold what it no longer shows, so this has no end. */
async function retryCollection(db: Database, row: Retry, log: Log): Promise<void> {
  const claimed = await claimRetry(db, row)
  if (!claimed) return
  const { collection } = JSON.parse(row.body) as { collection: string }
  try {
    await dropReads(row.tenant_id, collection)
    await dropRetry(db, { tenant: row.tenant_id, id: row.id })
  } catch (error) {
    log.error(
      error,
      `cms: who may read the collection ${collection} of ${row.tenant_id} changed and could not be announced; tried again in ${waitOf(claimed)}`,
    )
  }
}

/**
 * Tries again what entries and collections owe: the events a listener did not take and the announces that failed, until the time `until`.
 */
async function retryEntries(
  db: Database,
  {
    until,
    announce,
    listeners,
    log,
  }: { until: number; announce: NonNullable<Sweep["announce"]>; listeners: RunListeners; log: Log },
): Promise<void> {
  if (Date.now() >= until) return
  for (const row of await dueRetries(db, "entries")) {
    if (Date.now() >= until) return
    if (row.what === "collection") {
      await retryCollection(db, row, log)
      continue
    }
    const { collection, id } = JSON.parse(row.body) as Omit<EntryKey, "tenant">
    const entry = { tenant: row.tenant_id, collection, id }
    if (row.what === "listeners") await listeners(() => retryListeners(db, row, log))
    else await retryAnnounce(db, row, entry, announce, log)
  }
}

/** The lease of `cms:due` in seconds, one schedule apart: the sweep stops taking steps `SWEEP_MARGIN` ms before it ends. */
const LEASE = 60
const SWEEP_MARGIN = 10_000
/** The end of the sweep's time, in ms, that each step after the announces has for itself; the hook's is the time it has to answer. */
const REBUILD_SHARE = 10_000
const WEBHOOK_SHARE = 5000
const ENTRY_SHARE = 5000
/** How long a sweep waits for the listeners of one event, in ms. */
const LISTENER_WAIT = 3000
const SEARCH_SHARE = 10_000
/** The end of that share the asks of `cms_search_asks` leave to the sweep of the indexes. */
const REPAIR_SHARE = 5000
const SINCE_KEY = "cms:due:since"
/** `SINCE_KEY` of the database of one site. */
export const dueKey = (tenant: string): string => `${SINCE_KEY}:${encodeURIComponent(tenant)}`
/** The id of the last site whose database a sweep got to, when it left some for the next. */
const SITES_KEY = "cms:due:sites"
/** The most time one sweep gives the database of one site, in ms, and the end of it the announces leave to what comes after them. */
const SITE_TIME = 10_000
const SITE_SHARE = 3000

type StoredCursor = { at?: unknown; entry?: { tenant?: unknown; collection?: unknown; id?: unknown } }

function cursorOf(stored: StoredCursor | null | undefined): SweepCursor | undefined {
  if (typeof stored?.at !== "string") return undefined
  const at = new Date(stored.at)
  if (Number.isNaN(at.getTime())) return undefined
  const entry = stored.entry
  return typeof entry?.tenant === "string" && typeof entry.collection === "string" && typeof entry.id === "string"
    ? { at, entry: { tenant: entry.tenant, collection: entry.collection, id: entry.id } }
    : { at }
}

/**
 * `cms:due`: the sweep under `withLock("cms:due")`, so one instance sweeps at a time, and within the lock's lease, so the next
 * minute's run finds it released; what is left is swept then. Its cursor is written only inside the lease, where no other run has
 * taken the lock. A run that finds the lock held does nothing and resolves `false`. After the announces, each in a share of the time
 * they leave: the one rebuild they asked for or an earlier post owes, the webhooks the queue did not take, what entries owe, and the
 * search indexes; last, in what is left, the ended uploads of the media library.
 */
export async function runDue(
  db: Database,
  log?: Sweep["log"],
  search?: SearchSweep,
  {
    files,
    webhooks,
    rebuild,
    uploads,
    listenerWait = LISTENER_WAIT,
  }: {
    files?: MixedCollections["files"]
    webhooks?: Webhooks | undefined
    rebuild?: Rebuild | undefined
    uploads?: (limits: { until: number; log: Log }) => Promise<void>
    listenerWait?: number
  } = {},
): Promise<boolean> {
  const stop = Date.now() + LEASE * 1000 - SWEEP_MARGIN
  const outcome = await withLock(
    "cms:due",
    async () => {
      const storage = useStorage("data")
      const ownLog = log ?? useLogger().child({ name: "cms" })
      const purged = purgeAgain({ until: stop, log: ownLog }).catch((error: unknown) =>
        ownLog.error(error, "cms: the second purges of the CDN could not be read"),
      )
      const since = cursorOf(await storage.getItem<StoredCursor>(SINCE_KEY))
      const searchStart = search ? stop - SEARCH_SHARE : stop
      const entriesStart = searchStart - ENTRY_SHARE
      const webhooksStart = webhooks ? entriesStart - WEBHOOK_SHARE : entriesStart
      const entriesStop = rebuild ? webhooksStart - REBUILD_SHARE : webhooksStart
      const keepCursor = async ({ at, entry }: SweepCursor) => {
        if (Date.now() < stop) await storage.setItem(SINCE_KEY, { at: at.toISOString(), ...(entry ? { entry } : {}) })
      }
      const sweep: Sweep = {
        holds: () => Date.now() < entriesStop,
        ...(since ? { since } : {}),
        log: ownLog,
        files,
        search: search?.ask,
        webhooks: webhooks?.send,
        ...(rebuild ? { rebuild: { ask: rebuild.ask } } : {}),
        keepCursor,
        listeners: listenersWithin(entriesStop, listenerWait),
      }
      const next = await sweepDue(db, sweep)
      if (next) await keepCursor(next)
      if (Date.now() < stop) await rebuild?.post()
      await dropOldWebhooks(db, { until: entriesStart, log: ownLog })
      await webhooks?.again({ until: entriesStart })
      const listeners = listenersWithin(searchStart, listenerWait)
      const announce = announcer(db, { ...sweep, listeners }, ownLog)
      await retryEntries(db, { until: searchStart, announce, listeners, log: ownLog })
      if (search) {
        await askAgain(db, search.ask, stop - REPAIR_SHARE, ownLog)
        await search.sweep({ until: stop, log: ownLog })
      }
      if (Date.now() < stop) await uploads?.({ until: stop, log: ownLog })
      await purged
    },
    { ttl: LEASE },
  )
  return outcome.ran
}

interface SitesDueOptions {
  files?: MixedCollections["files"]
  search?: AskSearch | undefined
  webhooks?: Webhooks | undefined
  rebuild?: Rebuild | undefined
  uploads?: (db: Database, limits: { until: number; log: Log }) => Promise<void>
  listenerWait?: number
}

/** What `runDue` does with the rows, on the database of one site. */
async function runSiteDue(
  db: Database,
  tenant: string,
  log: Log,
  until: number,
  keep: KeepOpen,
  { files, search, webhooks, rebuild, uploads, listenerWait = LISTENER_WAIT }: SitesDueOptions,
): Promise<void> {
  const storage = useStorage("data")
  const key = dueKey(tenant)
  const since = cursorOf(await storage.getItem<StoredCursor>(key))
  const entriesStop = until - SITE_SHARE
  const keepCursor = async ({ at, entry }: SweepCursor) =>
    storage.setItem(key, { at: at.toISOString(), ...(entry ? { entry } : {}) })
  const sweep: Sweep = {
    holds: () => Date.now() < entriesStop,
    ...(since ? { since } : {}),
    log,
    files,
    search,
    webhooks: webhooks?.send,
    ...(rebuild ? { rebuild: { ask: rebuild.ask } } : {}),
    keepCursor,
    listeners: listenersWithin(entriesStop, listenerWait, keep),
  }
  const next = await sweepDue(db, sweep)
  if (next) await keepCursor(next)
  await dropOldWebhooks(db, { until, log })
  await webhooks?.again({ until, db })
  const listeners = listenersWithin(until, listenerWait, keep)
  await retryEntries(db, { until, announce: announcer(db, { ...sweep, listeners }, log), listeners, log })
  if (search) await askAgain(db, search, until, log)
  if (Date.now() < until) await uploads?.(db, { until, log })
}

/**
 * `cms:due` over the sites with a database of their own, under a lock of its own beside `runDue`: several at once, each for `SITE_TIME`
 * at most, so a slow or a broken one holds up no other. What a run did not get to comes first in the next. Resolves `false` when
 * another run holds the lock.
 */
export async function runSitesDue(
  sites: Pick<SiteDatabases, "each">,
  log: Log,
  options: SitesDueOptions = {},
): Promise<boolean> {
  const stop = Date.now() + LEASE * 1000 - SWEEP_MARGIN
  const outcome = await withLock(
    SITES_KEY,
    async () => {
      const storage = useStorage("data")
      const after = await storage.getItem<string>(SITES_KEY)
      const next = await sites.each(
        {
          what: "cms:due",
          status: ["active"],
          until: stop - SITE_TIME,
          wait: SITE_TIME + SITE_SHARE,
          ...(typeof after === "string" ? { after } : {}),
        },
        (db, tenant, keep) => runSiteDue(db, tenant, log, Math.min(stop, Date.now() + SITE_TIME), keep, options),
      )
      if (next !== undefined) await storage.setItem(SITES_KEY, next)
      else if (after) await storage.removeItem(SITES_KEY)
      if (Date.now() < stop) await options.rebuild?.post()
    },
    { ttl: LEASE },
  )
  return outcome.ran
}
