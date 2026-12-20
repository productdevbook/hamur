import type { Database } from "@hamur/db"
import { createError, revalidateTag, useLogger, type CursorPage } from "hamur/server"
import type { CmsComment, CmsCommentList } from "../comments.ts"
import { decodeCursor, encodeCursor } from "./admin/entries.ts"
import { commentsTag } from "./cache-tags.ts"
import { commentNodes, commentSource, type CommentBody } from "./comment-text.ts"
import { SITE_MAX, type Room } from "./form-room.ts"
import { DELETE_CHUNK, removeOld, type OldRowsRun } from "./old-rows.ts"
import { bindAs, bindJson, iso, readJson, statement, type Bind } from "./publish.ts"
import { sentIds } from "./visitor-post.ts"

/** The comments one entry keeps, and one site: at either no more are taken until some are deleted. */
export const ENTRY_MAX = 2000
/** The comments one page of the admin lists, and the most threads one read of an entry gives. */
export const COMMENTS_PAGE = 50
const DAY = 86_400_000
/** The days a comment nobody judged is kept, and one marked as spam. */
export const PENDING_DAYS = 365
export const SPAM_DAYS = 30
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
  /** Whether an account sent it; a guest can write any name. */
  account: boolean
  collection: string
  entry: string
  reply: boolean
  /** The text with its marks, each link with its whole address. */
  text: string
}

/** The metric of `cms_usage` that keeps the mark the owner was last told of. */
export const COMMENTS_METRIC = "comments"

/** A deleted comment that still has replies has no name, no user and no text, and is no comment to judge or to count. */
const PRESENT = "author_name <> ''"
const EMPTY = ["root", {}]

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
  body: CommentBody
  status: "pending" | "approved"
  address: string | undefined
  secret: string
  now?: Date
}

export interface StoredComment {
  result: "stored" | "same" | "full"
  id: string
  /** How full the site is, and the mark its owner was last told of. */
  room: Room
  told: number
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

/**
 * Stores a comment: `"same"` is one sent twice within a minute, which is kept once, and `"full"` one that is not stored, since the entry
 * or the site holds as many as it may. 404 for a reply to a comment that is not shown.
 */
export async function storeComment(site: CommentSite, comment: NewComment): Promise<StoredComment> {
  const { db, tenant } = site
  const { entry, name, user, body, status, now = new Date() } = comment
  const parent = comment.parent === undefined ? undefined : await threadOf(site, entry, comment.parent)
  const sender = { tenant, address: comment.address, secret: comment.secret, now }
  const ids = await sentIds(sender, "comments", entry.collection, entry.id, parent ?? null, name, body)
  const held = (await db.first<{
    in_entry: number | string
    in_site: number | string
    same: string | null
    told: number | string | null
  }>`${statement(
    (bind) =>
      `SELECT (SELECT count(*) FROM cms_comments WHERE ${ofEntry(bind, tenant, entry)}) AS in_entry, (SELECT count(*) FROM cms_comments WHERE tenant_id = ${bind(tenant)}) AS in_site, (SELECT min(id) FROM cms_comments WHERE tenant_id = ${bind(tenant)} AND id ${among(bind, ids)}) AS same, (SELECT value FROM cms_usage WHERE tenant_id = ${bind(tenant)} AND metric = ${bind(COMMENTS_METRIC)}) AS told`,
  )}`)!
  const room = { count: Number(held.in_site), max: SITE_MAX }
  const told = Number(held.told)
  if (held.same !== null) return { result: "same", id: held.same, room, told }
  if (Number(held.in_entry) >= ENTRY_MAX || room.count >= SITE_MAX) return { result: "full", id: ids[0], room, told }
  const { changes } = await db.run`${statement(
    (bind, dialect) =>
      `INSERT ${dialect === "mysql" ? "IGNORE " : ""}INTO cms_comments (tenant_id, id, collection, entry_id, parent_id, author_name, user_id, body, status, created_at) VALUES (${[tenant, ids[0], entry.collection, entry.id, parent ?? null, name, user ?? null].map((value) => bind(value)).join(", ")}, ${bindJson(bind, dialect, body)}, ${bind(status)}, ${bind(now)})${dialect === "mysql" ? "" : " ON CONFLICT DO NOTHING"}`,
  )}`
  if (changes === 0) return { result: "same", id: ids[0], room, told }
  room.count++
  return { result: "stored", id: ids[0], room, told }
}

/** Whether the comments of `user` are shown at once: one was approved on this site, and none marked as spam. */
export async function isTrusted({ db, tenant }: CommentSite, user: string): Promise<boolean> {
  const rows = await db.sql<{
    status: CommentStatus
  }>`SELECT DISTINCT status FROM cms_comments WHERE tenant_id = ${tenant} AND user_id = ${user} AND status IN ('approved', 'spam')`
  return rows.length === 1 && rows[0]!.status === "approved"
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

/** Which comments of a site: of one status, or by the exact name they show. */
export interface CommentFilter {
  status?: CommentStatus
  name?: string
}

const filtered = (bind: Bind, tenant: string, { status, name }: CommentFilter) => [
  `tenant_id = ${bind(tenant)}`,
  PRESENT,
  ...(status === undefined ? [] : [`status = ${bind(status)}`]),
  ...(name === undefined ? [] : [`author_name = ${bind(name)}`]),
]

/** One page of the comments of a site, the newest first. */
export async function listComments(
  { db, tenant }: CommentSite,
  { cursor, ...filter }: CommentFilter & { cursor?: string } = {},
): Promise<CursorPage<AdminComment>> {
  const after = cursor === undefined ? undefined : decodeCursor(cursor)
  if (after?.at === null) throw createError({ status: 400, message: "cursor must be a cursor this API returned" })
  const rows = await db.sql<
    Row & { status: CommentStatus; user_id: string | null; collection: string; entry_id: string }
  >`${statement((bind) => {
    const where = filtered(bind, tenant, filter)
    if (after) {
      const at = new Date(after.at!)
      where.push(`(created_at < ${bind(at)} OR (created_at = ${bind(at)} AND id < ${bind(after.id)}))`)
    }
    return `SELECT id, parent_id, author_name, user_id, body, status, created_at, collection, entry_id FROM cms_comments WHERE ${where.join(" AND ")} ORDER BY created_at DESC, id DESC LIMIT ${COMMENTS_PAGE + 1}`
  })}`
  const items = rows.slice(0, COMMENTS_PAGE).map((row) => ({
    id: row.id,
    at: iso(row.created_at)!,
    status: row.status,
    name: row.author_name,
    account: row.user_id !== null,
    collection: row.collection,
    entry: row.entry_id,
    reply: row.parent_id !== null,
    text: commentSource(commentNodes(readJson(db.dialect, row.body))),
  }))
  const last = items.at(-1)
  return { items, nextCursor: rows.length > COMMENTS_PAGE ? encodeCursor(last!.at, last!.id) : null }
}

export async function commentsRoom({ db, tenant }: CommentSite): Promise<Room> {
  const row = await db.first<{
    held: number | string
  }>`SELECT count(*) AS held FROM cms_comments WHERE tenant_id = ${tenant}`
  return { count: Number(row!.held), max: SITE_MAX }
}

const gone = () => createError({ status: 404, message: "This comment is not there any more" })

export async function markComment(
  { db, tenant }: CommentSite,
  id: string,
  status: CommentStatus,
): Promise<{ id: string; status: CommentStatus }> {
  const row = await db.first<{ collection: string; entry_id: string }>`${statement(
    (bind) =>
      `SELECT collection, entry_id FROM cms_comments WHERE tenant_id = ${bind(tenant)} AND id = ${bind(id)} AND ${PRESENT}`,
  )}`
  if (!row) throw gone()
  await db.run`UPDATE cms_comments SET status = ${status} WHERE tenant_id = ${tenant} AND id = ${id} AND author_name <> ''`
  await revalidateComments(tenant, [{ collection: row.collection, id: row.entry_id }])
  return { id, status }
}

interface Chosen {
  id: string
  parent_id: string | null
  collection: string
  entry_id: string
}

/**
 * Deletes `rows`: one with replies keeps its place without its name, its user and its text, so their thread stays whole, and goes with the
 * last of them.
 */
async function removeRows({ db, tenant }: CommentSite, rows: readonly Chosen[], audit?: ReturnType<typeof statement>) {
  const repliedOf = async (ids: readonly string[]): Promise<Set<string>> => {
    if (!ids.length) return new Set()
    const found = await db.sql<{ parent_id: string }>`${statement(
      (bind) =>
        `SELECT DISTINCT parent_id FROM cms_comments WHERE tenant_id = ${bind(tenant)} AND parent_id ${among(bind, ids)}`,
    )}`
    return new Set(found.map(({ parent_id }) => parent_id))
  }
  const replied = await repliedOf(rows.map(({ id }) => id))
  const [emptied, removed] = [true, false].map((has) =>
    rows.map(({ id }) => id).filter((id) => replied.has(id) === has),
  ) as [string[], string[]]
  await db.batch([
    ...(audit ? [db.run`${audit}`] : []),
    ...(emptied.length
      ? [
          db.run`${statement(
            (bind, dialect) =>
              `UPDATE cms_comments SET author_name = '', user_id = NULL, body = ${bindJson(bind, dialect, EMPTY)} WHERE tenant_id = ${bind(tenant)} AND id ${among(bind, emptied)}`,
          )}`,
        ]
      : []),
    ...(removed.length
      ? [
          db.run`${statement((bind) => `DELETE FROM cms_comments WHERE tenant_id = ${bind(tenant)} AND id ${among(bind, removed)}`)}`,
        ]
      : []),
  ])
  const parents = [...new Set(rows.flatMap(({ parent_id }) => (parent_id === null ? [] : [parent_id])))]
  const still = await repliedOf(parents)
  const empty = parents.filter((id) => !still.has(id))
  if (empty.length)
    await db.run`${statement(
      (bind) =>
        `DELETE FROM cms_comments WHERE tenant_id = ${bind(tenant)} AND id ${among(bind, empty)} AND author_name = ''`,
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
      return `SELECT id, parent_id, collection, entry_id FROM cms_comments WHERE ${where.join(" AND ")} LIMIT ${DELETE_CHUNK}`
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
      await removeRows(site, rows, round === 0 ? audit : undefined)
      deleted += rows.length
      touched.push(...rows.map(({ collection, entry_id }) => ({ collection, id: entry_id })))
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

/** Removes from every site the comments nobody judged for `PENDING_DAYS`, and those marked as spam older than `SPAM_DAYS`. */
export async function purgeComments(run: OldRowsRun): Promise<void> {
  const now = run.now ?? new Date()
  try {
    for (const [status, days] of [
      ["pending", PENDING_DAYS],
      ["spam", SPAM_DAYS],
    ] as const)
      await removeOld(run, "cms_comments", status, new Date(now.getTime() - days * DAY))
  } catch (error) {
    run.log.error(error, "cms: the old comments could not be removed; the next cms:purge removes them")
  }
}
