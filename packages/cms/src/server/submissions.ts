import type { Database } from "@hamur/db"
import { createError, type CursorPage } from "hamur/server"
import { sha256Hex } from "hamur/server/internal"
import { decodeCursor, encodeCursor } from "./admin/entries.ts"
import { bindAs, bindJson, iso, readJson, statement, type Bind } from "./publish.ts"

/** The rows one page of the list holds. */
export const SUBMISSIONS_PAGE = 50
/** The messages one form and one site keep; a site at either takes no more until some are deleted. */
export const FORM_MAX = 10_000
export const SITE_MAX = 50_000
const DAY = 86_400_000
/** The days a message is kept, and one marked as spam. */
export const KEPT_DAYS = 365
export const SPAM_DAYS = 30
/** The ms two posts of the same text from one address are one message for. */
const SAME_FOR = 60_000

export const STATUSES = ["new", "done", "spam"] as const
export type SubmissionStatus = (typeof STATUSES)[number]

export const isStatus = (value: unknown): value is SubmissionStatus => STATUSES.includes(value as SubmissionStatus)

/** A message a visitor sent with a form, as the admin lists it. */
export interface Submission {
  id: string
  at: string
  status: SubmissionStatus
  /** The values by the names of the fields the form had then. */
  data: Record<string, unknown>
}

export interface SubmissionSite {
  db: Database
  tenant: string
}

export interface Sent {
  form: string
  data: Record<string, unknown>
  /** The address of the visitor, of which nothing is stored; `undefined` when it is not known. */
  address: string | undefined
  /** Keeps the id from telling whether an address sent a text. */
  secret: string
  now?: Date
}

/** The ids the message has now and had a minute ago: one sent twice, as by a second click, is found by either. */
async function idsOf(tenant: string, { form, data, address, secret, now = new Date() }: Sent): Promise<string[]> {
  if (address === undefined) return [crypto.randomUUID()]
  const bucket = Math.floor(now.getTime() / SAME_FOR)
  const idAt = (at: number) => sha256Hex(JSON.stringify([secret, tenant, form, address, data, at]))
  return Promise.all([idAt(bucket), idAt(bucket - 1)])
}

/**
 * Stores a message of a form the site has: `"stored"`, or `"same"` for one sent twice within a minute, which is kept once. 404 for a form that
 * is gone, 503 for a site that holds as many as it may. The row of the form is locked first, as a delete of the form locks it, so no message
 * is left behind without one.
 */
export async function storeSubmission({ db, tenant }: SubmissionSite, sent: Sent): Promise<"stored" | "same"> {
  const { form, data, now = new Date() } = sent
  const ids = await idsOf(tenant, sent)
  // Read before the batch: counted inside it, the messages of two forms of a site would wait for each other on MySQL.
  const held = (await db.first<{
    in_form: number | string
    in_site: number | string
    same: number | string
  }>`${statement(
    (bind) =>
      `SELECT (SELECT count(*) FROM cms_submissions WHERE tenant_id = ${bind(tenant)} AND form = ${bind(form)}) AS in_form, (SELECT count(*) FROM cms_submissions WHERE tenant_id = ${bind(tenant)}) AS in_site, (SELECT count(*) FROM cms_submissions WHERE tenant_id = ${bind(tenant)} AND id IN (${ids.map((id) => bind(id)).join(", ")})) AS same`,
  )}`)!
  if (Number(held.same) > 0) return "same"
  if (Number(held.in_form) >= FORM_MAX || Number(held.in_site) >= SITE_MAX)
    throw createError({ status: 503, message: "This form takes no messages at the moment" })
  const lock = statement(
    (bind) => `UPDATE cms_collections SET version = version WHERE tenant_id = ${bind(tenant)} AND name = ${bind(form)}`,
  )
  const insert = statement(
    (bind, dialect) =>
      `INSERT ${dialect === "mysql" ? "IGNORE " : ""}INTO cms_submissions (tenant_id, id, form, data, created_at, status) SELECT tenant_id, ${bindAs(bind, dialect, ids[0]!, "text")}, name, ${bindJson(bind, dialect, data)}, ${bindAs(bind, dialect, now, "timestamptz")}, 'new' FROM cms_collections WHERE tenant_id = ${bind(tenant)} AND name = ${bind(form)}${dialect === "mysql" ? "" : " ON CONFLICT DO NOTHING"}`,
  )
  const [, stored] = await db.batch([db.run`${lock}`, db.run`${insert}`])
  if (stored.changes > 0) return "stored"
  if (await db.first`SELECT name FROM cms_collections WHERE tenant_id = ${tenant} AND name = ${form}`) return "same"
  throw noForm()
}

export const noForm = () => createError({ status: 404, message: "This form is not here any more" })

const bad = (message: string) => createError({ status: 400, message })

/** One page of the messages of `form`, the newest first, of one status when it is given. */
export async function listSubmissions(
  { db, tenant }: SubmissionSite,
  form: string,
  { status, cursor }: { status?: SubmissionStatus; cursor?: string } = {},
): Promise<CursorPage<Submission>> {
  const after = cursor ? decodeCursor(cursor) : undefined
  if (after?.at === null) throw bad("cursor must be a cursor this API returned")
  const rows = await db.sql<{
    id: string
    data: unknown
    created_at: unknown
    status: SubmissionStatus
  }>`${statement((bind) => {
    const where = [`tenant_id = ${bind(tenant)}`, `form = ${bind(form)}`]
    if (status !== undefined) where.push(`status = ${bind(status)}`)
    if (after) {
      const at = new Date(after.at!)
      where.push(`(created_at < ${bind(at)} OR (created_at = ${bind(at)} AND id < ${bind(after.id)}))`)
    }
    return `SELECT id, data, created_at, status FROM cms_submissions WHERE ${where.join(" AND ")} ORDER BY created_at DESC, id DESC LIMIT ${SUBMISSIONS_PAGE + 1}`
  })}`
  const items = rows.slice(0, SUBMISSIONS_PAGE).map((row) => ({
    id: row.id,
    at: iso(row.created_at)!,
    status: row.status,
    data: readJson(db.dialect, row.data) as Record<string, unknown>,
  }))
  const last = items.at(-1)
  return { items, nextCursor: rows.length > SUBMISSIONS_PAGE ? encodeCursor(last!.at, last!.id) : null }
}

const GONE = "This message is not there any more"

export async function markSubmission(
  { db, tenant }: SubmissionSite,
  form: string,
  id: string,
  status: SubmissionStatus,
): Promise<{ id: string; status: SubmissionStatus }> {
  const { changes } =
    await db.run`UPDATE cms_submissions SET status = ${status} WHERE tenant_id = ${tenant} AND form = ${form} AND id = ${id}`
  // MySQL may count a row that already has the status as not changed.
  if (
    changes === 0 &&
    !(await db.first`SELECT id FROM cms_submissions WHERE tenant_id = ${tenant} AND form = ${form} AND id = ${id}`)
  )
    throw createError({ status: 404, message: GONE })
  return { id, status }
}

/**
 * Deletes for good the message `id` of `form`, or those of one status, or all of them, with one audit row that says who did it and nothing of
 * what they held; 404 for one that is gone.
 */
export async function deleteSubmissions(
  { db, tenant }: SubmissionSite,
  user: string,
  form: string,
  which: { id: string } | { status?: SubmissionStatus },
): Promise<{ deleted: number }> {
  const where = (bind: Bind) =>
    [
      `tenant_id = ${bind(tenant)}`,
      `form = ${bind(form)}`,
      ...("id" in which ? [`id = ${bind(which.id)}`] : []),
      ...("status" in which && which.status !== undefined ? [`status = ${bind(which.status)}`] : []),
    ].join(" AND ")
  const audit = statement(
    (bind, dialect) =>
      `INSERT INTO cms_audit (tenant_id, at, id, user_id, action, collection) SELECT tenant_id, ${bindAs(bind, dialect, new Date(), "timestamptz")}, ${bindAs(bind, dialect, crypto.randomUUID(), "text")}, ${bindAs(bind, dialect, user, "text")}, 'submission:delete', name FROM cms_collections WHERE tenant_id = ${bind(tenant)} AND name = ${bind(form)} AND EXISTS (SELECT 1 FROM cms_submissions WHERE ${where(bind)})`,
  )
  const remove = statement((bind) => `DELETE FROM cms_submissions WHERE ${where(bind)}`)
  const [, { changes }] = await db.batch([db.run`${audit}`, db.run`${remove}`])
  if (changes === 0 && "id" in which) throw createError({ status: 404, message: GONE })
  return { deleted: changes }
}

/** Removes from every site the messages older than `KEPT_DAYS`, and those marked as spam older than `SPAM_DAYS`. */
export async function purgeSubmissions({
  db,
  log,
  now = new Date(),
  signal,
}: {
  db: Database
  log: { error(error: unknown, message: string): void }
  now?: Date
  signal?: AbortSignal
}): Promise<void> {
  if (signal?.aborted) return
  const before = (days: number) => new Date(now.getTime() - days * DAY)
  try {
    await db.run`DELETE FROM cms_submissions WHERE created_at <= ${before(KEPT_DAYS)} OR (status = 'spam' AND created_at <= ${before(SPAM_DAYS)})`
  } catch (error) {
    log.error(error, "cms: the old messages of forms could not be removed; the next cms:purge removes them")
  }
}
