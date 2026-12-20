import type { Database } from "@hamur/db"
import { createError, revalidateTag, useLogger, type CursorPage } from "hamur/server"
import { sha256Hex } from "hamur/server/internal"
import type { CmsComment, CmsCommentList } from "../comments.ts"
import { decodeCursor, encodeCursor } from "./admin/entries.ts"
import { commentsTag } from "./cache-tags.ts"
import { commentName, commentNodes, commentSource, type CommentBody } from "./comment-text.ts"
import { SITE_MAX, type Room } from "./form-room.ts"
import { DELETE_CHUNK, removeOld, type OldRowsRun } from "./old-rows.ts"
import { bindAs, bindJson, iso, readJson, statement, type Bind } from "./publish.ts"
import { sentIds } from "./visitor-post.ts"

/** The comments one entry holds: of those that wait fewer, which take no place of the approved ones. */
export const ENTRY_ROOM = { approved: 2000, pending: 200 }
/** The comments one site holds. */
export const SITE_ROOM = { approved: SITE_MAX, pending: 5000 }
/** The comments of one sender that wait at once, on an entry and on the site. */
export const SENDER_ROOM = { entry: 3, site: 10 }
/** The comments one page of the admin lists, and the most threads one read of an entry gives. */
export const COMMENTS_PAGE = 50
const DAY = 86_400_000
/** The days a comment nobody judged is kept, and one marked as spam. */
export const PENDING_DAYS = 365
export const SPAM_DAYS = 30
/** The comments one step of the purge removes: each can be of another site, and D1 binds at most 100 values. */
const PURGE_CHUNK = 45
/** The rounds of `DELETE_CHUNK` comments one request deletes. */
const ROUNDS_MAX = 10

export const COMMENT_STATUSES = ["pending", "approved", "spam"] as const
export type CommentStatus = (typeof COMMENT_STATUSES)[number]

export interface CommentSite {
  db: Database
  tenant: string
}

export interface CommentedEntry {
  collection: string
  id: string
}

/** A comment as the admin lists it. */
export interface AdminComment {
  id: string
  at: string
  status: CommentStatus
  name: string
  /** The id of the account that sent it, if one did. */
  user?: string
  /** Whether the sender typed the name, which anyone can; else it is the name of the account. */
  typed: boolean
  collection: string
  entry: string
  reply: boolean
  /** The text with its marks, each link with its whole address. */
  text: string
}

/** A deleted comment that still has replies has no name, no user and no text, and is no comment to judge or to count. */
const PRESENT = "author_name <> ''"
const EMPTY = ["root", {}]
const NAMED = 1

const ofEntry = (bind: Bind, tenant: string, { collection, id }: CommentedEntry, as = "") =>
  `${as}tenant_id = ${bind(tenant)} AND ${as}collection = ${bind(collection)} AND ${as}entry_id = ${bind(id)}`

const among = (bind: Bind, ids: readonly string[]) => `IN (${ids.map((id) => bind(id)).join(", ")})`

/** Drops what shows the comments of `entries`; a failure is logged, since the write is committed. */
export async function revalidateComments(tenant: string, entries: readonly CommentedEntry[]): Promise<void> {
  const tags = [...new Set(entries.map(({ collection, id }) => commentsTag(tenant, collection, id)))]
  try {
    if (tags.length) await revalidateTag(tags, { mode: "expire" })
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(error, `cms: comments of ${tenant} changed, but the cached pages that show them are not revalidated`)
  }
}

export interface NewComment {
  entry: CommentedEntry
  /** The comment it answers. */
  parent?: string | undefined
  name: string
  /** The signed-in user. */
  user?: string | undefined
  /** Whether `name` was typed and is not the one of the account. */
  typed: boolean
  body: CommentBody
  status: "pending" | "approved"
  address: string | undefined
  secret: string
  now?: Date
}

/** How full an entry or the site is of the comments of one status, and the mark its owner was last told of. */
export interface CommentRoom {
  of: "entry" | "site"
  status: "approved" | "pending"
  room: Room
  metric: string
  told: number
}

export interface StoredComment {
  result: "stored" | "same" | "full" | "waiting"
  id: string
  /** What a visitor is told of it: one that was sent twice may be judged already, and one marked as spam still waits. */
  status: "pending" | "approved"
  rooms: CommentRoom[]
}

const NO_PARENT = "The comment you answer is not there any more"

/** The comment whose thread a reply joins: threads have one level, so a reply to a reply joins the one above both. */
async function threadOf({ db, tenant }: CommentSite, entry: CommentedEntry, id: string): Promise<string> {
  const find = (one: string) =>
    db.first<{ parent_id: string | null; author_name: string }>`${statement(
      (bind) =>
        `SELECT parent_id, author_name FROM cms_comments WHERE ${ofEntry(bind, tenant, entry)} AND id = ${bind(one)} AND status = 'approved'`,
    )}`
  const parent = await find(id)
  const root = parent?.parent_id ?? id
  if (!parent?.author_name || (root !== id && !(await find(root))))
    throw createError({ status: 404, message: NO_PARENT })
  return root
}

const ROOMS = [
  ["entry", "approved"],
  ["entry", "pending"],
  ["site", "approved"],
  ["site", "pending"],
] as const

async function roomsOf({ db, tenant }: CommentSite, entry: CommentedEntry): Promise<CommentRoom[]> {
  const own = (await sha256Hex(JSON.stringify([entry.collection, entry.id]))).slice(0, 32)
  const rooms = ROOMS.map(([of, status]) => ({
    of,
    status,
    metric: `comments:${status}${of === "entry" ? `:${own}` : ""}`,
  }))
  const [held, told] = await Promise.all([
    db.first<Record<string, number | string>>`${statement(
      (bind) =>
        `SELECT ${rooms
          .map(
            ({ of, status }) =>
              `(SELECT count(*) FROM cms_comments WHERE ${of === "entry" ? ofEntry(bind, tenant, entry) : `tenant_id = ${bind(tenant)}`} AND status = '${status}') AS ${of}_${status}`,
          )
          .join(", ")}`,
    )}`,
    db.sql<{ metric: string; value: number | string }>`${statement(
      (bind) =>
        `SELECT metric, value FROM cms_usage WHERE tenant_id = ${bind(tenant)} AND metric ${among(
          bind,
          rooms.map(({ metric }) => metric),
        )}`,
    )}`,
  ])
  return rooms.map(({ of, status, metric }) => ({
    of,
    status,
    metric,
    room: { count: Number(held![`${of}_${status}`]), max: (of === "entry" ? ENTRY_ROOM : SITE_ROOM)[status] },
    told: Number(told.find((row) => row.metric === metric)?.value ?? 0),
  }))
}

/**
 * Stores a comment: `"same"` is one sent twice within a minute, which is kept once. Not stored is `"full"`, when the entry or the site holds
 * as many as it may, and `"waiting"`, when as many of its sender wait as may. 404 for a reply to a comment that is not shown.
 */
export async function storeComment(site: CommentSite, comment: NewComment): Promise<StoredComment> {
  const { db, tenant } = site
  const { entry, name, user, typed, body, status, secret, address, now = new Date() } = comment
  const parent = comment.parent === undefined ? undefined : await threadOf(site, entry, comment.parent)
  const ids = await sentIds(
    { tenant, address, secret, now },
    "comments",
    entry.collection,
    entry.id,
    parent ?? null,
    user ?? null,
    name,
    body,
  )
  const who = user === undefined ? address && ["address", address] : ["user", user]
  // Kept only while the comment waits, and keyed, so it tells no address.
  const sender = status === "pending" && who ? await sha256Hex(JSON.stringify([secret, tenant, ...who])) : null
  const [rooms, held] = await Promise.all([
    roomsOf(site, entry),
    db.first<{ same: string | null; on_entry: number | string; on_site: number | string }>`${statement((bind) => {
      const same = `(SELECT min(id) FROM cms_comments WHERE tenant_id = ${bind(tenant)} AND id ${among(bind, ids)}) AS same`
      const onEntry = `(SELECT count(*) FROM cms_comments WHERE ${ofEntry(bind, tenant, entry)} AND sender = ${bind(sender)}) AS on_entry`
      const onSite = `(SELECT count(*) FROM cms_comments WHERE tenant_id = ${bind(tenant)} AND sender = ${bind(sender)}) AS on_site`
      return `SELECT ${same}, ${onEntry}, ${onSite}`
    })}`,
  ])
  if (held!.same !== null) {
    const id = held!.same
    const row = await db.first<{
      status: CommentStatus
    }>`SELECT status FROM cms_comments WHERE tenant_id = ${tenant} AND id = ${id}`
    return { result: "same", id, status: row?.status === "approved" ? "approved" : "pending", rooms }
  }
  const isFull = rooms.some(
    (one) => (one.status === "approved" || one.status === status) && one.room.count >= one.room.max,
  )
  if (isFull) return { result: "full", id: ids[0], status, rooms }
  if (Number(held!.on_entry) >= SENDER_ROOM.entry || Number(held!.on_site) >= SENDER_ROOM.site)
    return { result: "waiting", id: ids[0], status, rooms }
  const { changes } = await db.run`${statement(
    (bind, dialect) =>
      `INSERT ${dialect === "mysql" ? "IGNORE " : ""}INTO cms_comments (tenant_id, id, collection, entry_id, parent_id, author_name, account_name, user_id, sender, body, status, created_at) VALUES (${[tenant, ids[0], entry.collection, entry.id, parent ?? null, name, typed ? 0 : NAMED, user ?? null, sender].map((value) => bind(value)).join(", ")}, ${bindJson(bind, dialect, body)}, ${bind(status)}, ${bind(now)})${dialect === "mysql" ? "" : " ON CONFLICT DO NOTHING"}`,
  )}`
  if (changes === 0) return { result: "same", id: ids[0], status, rooms }
  if (
    parent !== undefined &&
    !(await db.first`SELECT id FROM cms_comments WHERE tenant_id = ${tenant} AND id = ${parent}`)
  ) {
    await dropComment(site, ids[0])
    throw createError({ status: 404, message: NO_PARENT })
  }
  for (const one of rooms) if (one.status === status) one.room.count++
  return { result: "stored", id: ids[0], status, rooms }
}

/**
 * Whether the comments of `user` are shown at once: the last thing a moderator said of them was an approval, of the name the account has
 * now.
 */
export async function isTrusted({ db, tenant }: CommentSite, user: string, name: string): Promise<boolean> {
  const row = await db.first<{
    name: string | null
  }>`SELECT name FROM cms_comment_authors WHERE tenant_id = ${tenant} AND user_id = ${user}`
  return row?.name === name
}

interface Row {
  id: string
  parent_id: string | null
  author_name: string
  body: unknown
  created_at: unknown
}

const SHOWN = "c.id, c.parent_id, c.author_name, c.body, c.created_at"

/** The approved comments of an entry: `limit` threads, the newest first, each with its approved replies, the oldest first. */
export async function readComments(
  { db, tenant }: CommentSite,
  entry: CommentedEntry,
  { limit, cursor }: { limit: number; cursor?: string | undefined },
): Promise<Pick<CmsCommentList, "count" | "items" | "next">> {
  const after = cursor === undefined ? undefined : decodeCursor(cursor)
  if (after?.at === null) throw createError({ status: 400, message: "cursor must be a cursor this API returned" })
  const replied =
    "EXISTS (SELECT 1 FROM cms_comments r WHERE r.tenant_id = c.tenant_id AND r.parent_id = c.id AND r.status = 'approved' AND r.author_name <> '')"
  const [counted, roots] = await Promise.all([
    db.first<{ shown: number | string }>`${statement(
      (bind) =>
        `SELECT count(*) AS shown FROM cms_comments c WHERE ${ofEntry(bind, tenant, entry, "c.")} AND c.status = 'approved' AND c.author_name <> '' AND (c.parent_id IS NULL OR EXISTS (SELECT 1 FROM cms_comments p WHERE p.tenant_id = c.tenant_id AND p.id = c.parent_id AND p.status = 'approved'))`,
    )}`,
    db.sql<Row>`${statement((bind) => {
      const where = [
        ofEntry(bind, tenant, entry, "c."),
        "c.status = 'approved' AND c.parent_id IS NULL",
        `(c.author_name <> '' OR ${replied})`,
      ]
      if (after) {
        const at = new Date(after.at!)
        where.push(`(c.created_at < ${bind(at)} OR (c.created_at = ${bind(at)} AND c.id < ${bind(after.id)}))`)
      }
      return `SELECT ${SHOWN} FROM cms_comments c WHERE ${where.join(" AND ")} ORDER BY c.created_at DESC, c.id DESC LIMIT ${limit + 1}`
    })}`,
  ])
  const threads = roots.slice(0, limit)
  const replies = threads.length
    ? await db.sql<Row>`${statement(
        (bind) =>
          `SELECT ${SHOWN} FROM cms_comments c WHERE c.tenant_id = ${bind(tenant)} AND c.parent_id ${among(
            bind,
            threads.map(({ id }) => id),
          )} AND c.status = 'approved' AND c.author_name <> '' ORDER BY c.created_at, c.id`,
      )}`
    : []
  const shown = ({ id, author_name: name, body, created_at }: Row): CmsComment => ({
    id,
    name,
    at: iso(created_at)!,
    body: commentNodes(readJson(db.dialect, body)),
    ...(name === "" ? { deleted: true as const } : {}),
  })
  const byThread = Map.groupBy(replies, ({ parent_id }) => parent_id)
  const last = threads.at(-1)
  return {
    count: Number(counted!.shown),
    items: threads.map((row) => ({ ...shown(row), replies: (byThread.get(row.id) ?? []).map(shown) })),
    ...(roots.length > limit ? { next: encodeCursor(iso(last!.created_at), last!.id) } : {}),
  }
}

/** Which comments of a site: of one status, by the name they show, or of the account with the id `user`, whatever their names. */
export interface CommentFilter {
  status?: CommentStatus
  name?: string
  user?: string
}

const filtered = (bind: Bind, tenant: string, { status, name, user }: CommentFilter) => [
  `tenant_id = ${bind(tenant)}`,
  PRESENT,
  ...(status === undefined ? [] : [`status = ${bind(status)}`]),
  ...(name === undefined ? [] : [`author_name = ${bind(commentName(name) ?? name)}`]),
  ...(user === undefined ? [] : [`user_id = ${bind(user)}`]),
]

/** One page of the comments of a site, the newest first. */
export async function listComments(
  { db, tenant }: CommentSite,
  { cursor, ...filter }: CommentFilter & { cursor?: string } = {},
): Promise<CursorPage<AdminComment>> {
  const after = cursor === undefined ? undefined : decodeCursor(cursor)
  if (after?.at === null) throw createError({ status: 400, message: "cursor must be a cursor this API returned" })
  const rows = await db.sql<
    Row & {
      status: CommentStatus
      user_id: string | null
      account_name: number | string
      collection: string
      entry_id: string
    }
  >`${statement((bind) => {
    const where = filtered(bind, tenant, filter)
    if (after) {
      const at = new Date(after.at!)
      where.push(`(created_at < ${bind(at)} OR (created_at = ${bind(at)} AND id < ${bind(after.id)}))`)
    }
    return `SELECT id, parent_id, author_name, account_name, user_id, body, status, created_at, collection, entry_id FROM cms_comments WHERE ${where.join(" AND ")} ORDER BY created_at DESC, id DESC LIMIT ${COMMENTS_PAGE + 1}`
  })}`
  const items = rows.slice(0, COMMENTS_PAGE).map((row) => ({
    id: row.id,
    at: iso(row.created_at)!,
    status: row.status,
    name: row.author_name,
    ...(row.user_id === null ? {} : { user: row.user_id }),
    typed: Number(row.account_name) !== NAMED,
    collection: row.collection,
    entry: row.entry_id,
    reply: row.parent_id !== null,
    text: commentSource(commentNodes(readJson(db.dialect, row.body))),
  }))
  const last = items.at(-1)
  return { items, nextCursor: rows.length > COMMENTS_PAGE ? encodeCursor(last!.at, last!.id) : null }
}

/** How full a site is of the comments that are shown, and of those that wait. */
export interface CommentsRoom {
  approved: Room
  pending: Room
}

export async function commentsRoom({ db, tenant }: CommentSite): Promise<CommentsRoom> {
  const rows = await db.sql<{
    status: CommentStatus
    held: number | string
  }>`SELECT status, count(*) AS held FROM cms_comments WHERE tenant_id = ${tenant} GROUP BY status`
  const roomOf = (status: "approved" | "pending") => ({
    count: Number(rows.find((row) => row.status === status)?.held ?? 0),
    max: SITE_ROOM[status],
  })
  return { approved: roomOf("approved"), pending: roomOf("pending") }
}

const gone = () => createError({ status: 404, message: "This comment is not there any more" })

/**
 * What a moderator's word on a comment of `user` says of the account: an approval trusts the `name` the account had, spam ends the trust
 * until the next approval, and a comment taken back ends it too. Kept apart from the comments, so no delete brings trust back.
 */
function judged(tenant: string, user: string, status: CommentStatus, name: string | undefined) {
  if (status === "approved" && name === undefined) return undefined
  return statement((bind, dialect) => {
    if (status === "pending")
      return `DELETE FROM cms_comment_authors WHERE tenant_id = ${bind(tenant)} AND user_id = ${bind(user)} AND name IS NOT NULL`
    const values = [tenant, user, status === "approved" ? name! : null].map((value) => bind(value)).join(", ")
    return `INSERT INTO cms_comment_authors (tenant_id, user_id, name) VALUES (${values}) ${dialect === "mysql" ? "ON DUPLICATE KEY UPDATE name = VALUES(name)" : "ON CONFLICT (tenant_id, user_id) DO UPDATE SET name = excluded.name"}`
  })
}

export async function markComment(
  { db, tenant }: CommentSite,
  id: string,
  status: CommentStatus,
): Promise<{ id: string; status: CommentStatus }> {
  const row = await db.first<{
    collection: string
    entry_id: string
    user_id: string | null
    author_name: string
    account_name: number | string
  }>`${statement(
    (bind) =>
      `SELECT collection, entry_id, user_id, author_name, account_name FROM cms_comments WHERE tenant_id = ${bind(tenant)} AND id = ${bind(id)} AND ${PRESENT}`,
  )}`
  if (!row) throw gone()
  const name = Number(row.account_name) === NAMED ? row.author_name : undefined
  const trust = row.user_id === null ? undefined : judged(tenant, row.user_id, status, name)
  await db.batch([
    db.run`UPDATE cms_comments SET status = ${status}, sender = NULL WHERE tenant_id = ${tenant} AND id = ${id} AND author_name <> ''`,
    ...(trust ? [db.run`${trust}`] : []),
  ])
  await revalidateComments(tenant, [{ collection: row.collection, id: row.entry_id }])
  return { id, status }
}

interface Chosen {
  tenant_id: string
  id: string
  parent_id: string | null
  user_id: string | null
  collection: string
  entry_id: string
}

const CHOSEN = "tenant_id, id, parent_id, user_id, collection, entry_id"

/** The condition of `rows`, which may be of several sites. */
const rowsIn = (bind: Bind, rows: ReadonlyArray<Pick<Chosen, "tenant_id" | "id">>, column = "id") =>
  `(${[...Map.groupBy(rows, ({ tenant_id }) => tenant_id)]
    .map(
      ([tenant, own]) =>
        `(tenant_id = ${bind(tenant)} AND ${column} ${among(
          bind,
          own.map(({ id }) => id),
        )})`,
    )
    .join(" OR ")})`

/**
 * Deletes `rows`, with `status` only while they have it: one with replies keeps its place, shown without its name, its user and its text, so
 * their thread stays whole, and goes with the last of them. Answers how many it changed, and those that kept their place.
 */
async function removeRows(
  db: Database,
  rows: readonly Chosen[],
  { audit, status }: { audit?: ReturnType<typeof statement> | undefined; status?: CommentStatus } = {},
): Promise<{ changed: number; emptied: Chosen[] }> {
  const keyOf = (tenant: string, id: string) => JSON.stringify([tenant, id])
  const repliedOf = async (ids: ReadonlyArray<Pick<Chosen, "tenant_id" | "id">>): Promise<Set<string>> => {
    if (!ids.length) return new Set()
    const found = await db.sql<{ tenant_id: string; parent_id: string }>`${statement(
      (bind) => `SELECT DISTINCT tenant_id, parent_id FROM cms_comments WHERE ${rowsIn(bind, ids, "parent_id")}`,
    )}`
    return new Set(found.map(({ tenant_id, parent_id }) => keyOf(tenant_id, parent_id)))
  }
  /** Deletes the replies stored while what they answer was deleted; `storeComment` drops one that is stored after this. */
  const dropLate = async (gone: ReadonlyArray<Pick<Chosen, "tenant_id" | "id">>) => {
    const late = await repliedOf(gone)
    const answered = gone.filter(({ tenant_id, id }) => late.has(keyOf(tenant_id, id)))
    if (!answered.length) return
    const there = await db.sql<{ tenant_id: string; id: string }>`${statement(
      (bind) => `SELECT tenant_id, id FROM cms_comments WHERE ${rowsIn(bind, answered)}`,
    )}`
    const kept = new Set(there.map(({ tenant_id, id }) => keyOf(tenant_id, id)))
    const lost = answered.filter(({ tenant_id, id }) => !kept.has(keyOf(tenant_id, id)))
    if (lost.length)
      await db.run`${statement((bind) => `DELETE FROM cms_comments WHERE ${rowsIn(bind, lost, "parent_id")}`)}`
  }
  const replied = await repliedOf(rows)
  const [emptied, removed] = [true, false].map((has) =>
    rows.filter(({ tenant_id, id }) => replied.has(keyOf(tenant_id, id)) === has),
  ) as [Chosen[], Chosen[]]
  const still = status === undefined ? "" : ` AND status = '${status}'`
  const written = await db.batch([
    ...(emptied.length
      ? [
          db.run`${statement(
            (bind, dialect) =>
              `UPDATE cms_comments SET author_name = '', account_name = 0, user_id = NULL, sender = NULL, status = 'approved', body = ${bindJson(bind, dialect, EMPTY)} WHERE ${rowsIn(bind, emptied)}${still}`,
          )}`,
        ]
      : []),
    ...(removed.length
      ? [db.run`${statement((bind) => `DELETE FROM cms_comments WHERE ${rowsIn(bind, removed)}${still}`)}`]
      : []),
    ...(audit ? [db.run`${audit}`] : []),
  ])
  await dropLate(removed)
  const parents = rows.flatMap(({ tenant_id, parent_id }) => (parent_id === null ? [] : [{ tenant_id, id: parent_id }]))
  const answered = await repliedOf(parents)
  const empty = [
    ...new Map(
      parents.map((one) => [keyOf(one.tenant_id, one.id), one] as const).filter(([key]) => !answered.has(key)),
    ),
  ].map(([, one]) => one)
  if (empty.length) {
    await db.run`${statement((bind) => `DELETE FROM cms_comments WHERE ${rowsIn(bind, empty)} AND author_name = ''`)}`
    await dropLate(empty)
  }
  const own = audit ? written.slice(0, -1) : written
  return { changed: own.reduce((sum, { changes }) => sum + changes, 0), emptied }
}

/** Forgets the trusted names of accounts without a comment; that one was marked as spam stays, by the id of the account alone. */
async function forgetNames({ db, tenant }: CommentSite, rows: readonly Chosen[]): Promise<void> {
  const users = [...new Set(rows.flatMap(({ user_id }) => (user_id === null ? [] : [user_id])))]
  if (users.length)
    await db.run`${statement(
      (bind) =>
        `DELETE FROM cms_comment_authors WHERE tenant_id = ${bind(tenant)} AND name IS NOT NULL AND user_id ${among(bind, users)} AND NOT EXISTS (SELECT 1 FROM cms_comments c WHERE c.tenant_id = cms_comment_authors.tenant_id AND c.user_id = cms_comment_authors.user_id)`,
    )}`
}

/**
 * Deletes for good the comment `id`, or those `which` names, with one audit row that says who did it and nothing of what they held; 404
 * for one that is gone. `left` says that there are more than one request deletes.
 */
export async function deleteComments(
  site: CommentSite,
  user: string,
  which: { id: string } | CommentFilter,
): Promise<{ deleted: number; left?: true }> {
  const { db, tenant } = site
  const choose = () =>
    db.sql<Chosen>`${statement((bind) => {
      const where = filtered(bind, tenant, "id" in which ? {} : which)
      if ("id" in which) where.push(`id = ${bind(which.id)}`)
      return `SELECT ${CHOSEN} FROM cms_comments WHERE ${where.join(" AND ")} LIMIT ${DELETE_CHUNK}`
    })}`
  const touched: CommentedEntry[] = []
  let deleted = 0
  let rows = await choose()
  if ("id" in which && !rows.length) throw gone()
  const only = "id" in which ? rows[0] : undefined
  const audit = statement(
    (bind, dialect) =>
      `INSERT INTO cms_audit (tenant_id, at, id, user_id, action, collection, entry_id) VALUES (${bind(tenant)}, ${bind(new Date())}, ${bind(crypto.randomUUID())}, ${bind(user)}, 'comment:delete', ${bindAs(bind, dialect, only?.collection ?? null, "text")}, ${bindAs(bind, dialect, only?.entry_id ?? null, "text")})`,
  )
  try {
    for (let round = 0; rows.length && round < ROUNDS_MAX; round++) {
      // Before the delete: it may be committed when a step after it fails.
      touched.push(...rows.map(({ collection, entry_id }) => ({ collection, id: entry_id })))
      await removeRows(db, rows, { audit: round === 0 ? audit : undefined })
      await forgetNames(site, rows)
      deleted += rows.length
      rows = rows.length === DELETE_CHUNK ? await choose() : []
    }
  } finally {
    await revalidateComments(tenant, touched)
  }
  return { deleted, ...(rows.length ? { left: true as const } : {}) }
}

/** Deletes what was stored for an entry that went away while its comment was sent. */
export const dropComment = async ({ db, tenant }: CommentSite, id: string): Promise<void> =>
  void (await db.run`DELETE FROM cms_comments WHERE tenant_id = ${tenant} AND id = ${id}`)

/**
 * Removes from every site the comments nobody judged for `PENDING_DAYS`, and those marked as spam older than `SPAM_DAYS`, as a delete in the
 * admin does: the answers to one stay, below the place it had.
 */
export async function purgeComments(run: OldRowsRun): Promise<void> {
  const now = run.now ?? new Date()
  const remove = (status: CommentStatus) => async (rows: Chosen[]) => {
    const { changed, emptied } = await removeRows(run.db, rows, { status })
    for (const [tenant, own] of Map.groupBy(emptied, ({ tenant_id }) => tenant_id))
      await revalidateComments(
        tenant,
        own.map(({ collection, entry_id }) => ({ collection, id: entry_id })),
      )
    return changed
  }
  try {
    for (const [status, days] of [
      ["pending", PENDING_DAYS],
      ["spam", SPAM_DAYS],
    ] as const)
      await removeOld<Chosen>(
        run,
        { table: "cms_comments", columns: CHOSEN, chunk: PURGE_CHUNK },
        status,
        new Date(now.getTime() - days * DAY),
        remove(status),
      )
  } catch (error) {
    run.log.error(error, "cms: the old comments could not be removed; the next cms:purge removes them")
  }
}
