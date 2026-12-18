import { createError, type SqlFragment } from "hamur/server"
import type { Database } from "@hamur/db"
import { bindAs, iso, statement, type Bind } from "./publish.ts"
import { decodedPath, redirectRowProblem } from "./request.ts"

/** The rows one page of the admin's list holds. */
export const REDIRECT_PAGE = 50

/** The longest `from_path` every database of the CMS holds. */
const FROM_MAX = 512

/** A row of `cms_redirects` as the admin lists it. */
export interface AdminRedirect {
  from: string
  to: string
  status: number
  source: "slug" | "manual"
  createdAt: string
}

/** The condition of a row of `cms_entries`, `alias` before its columns, that visitors read at `now`. */
const live = (bind: Bind, alias: string, now: Date) =>
  `${alias}.status IN ('published', 'scheduled') AND ${alias}.published_at <= ${bind(now)} AND (${alias}.unpublish_at IS NULL OR ${alias}.unpublish_at > ${bind(now)}) AND ${alias}.hidden = 0 AND ${alias}.trashed_at IS NULL`

/** The write of an entry whose batch a redirect statement is part of. */
export interface EntryWrite {
  tenant: string
  collection: string
  id: string
  writeId: string
  now: Date
}

const written = (bind: Bind, alias: string, { tenant, collection, id, writeId }: EntryWrite) =>
  `${alias}.tenant_id = ${bind(tenant)} AND ${alias}.collection = ${bind(collection)} AND ${alias}.id = ${bind(id)} AND ${alias}.write_id = ${bind(writeId)}`

/** Deletes the redirect from the path of the entry the write left live, which it would hide. */
export const releasePath = (write: EntryWrite): SqlFragment =>
  statement(
    (bind) =>
      `DELETE FROM cms_redirects WHERE tenant_id = ${bind(write.tenant)} AND from_path = (SELECT e.path FROM cms_entries e WHERE ${written(bind, "e", write)} AND ${live(bind, "e", write.now)})`,
  )

/** An entry's path as a redirect's target, where a `?` or a `#` would start a query or a fragment. */
const asTarget = (path: string) => path.replace(/[?#]/g, encodeURIComponent)

/** The ways a row names `path` as its target: as it is and percent-encoded. */
const targetsOf = (path: string) => [asTarget(path), asTarget(encodeURI(path.toWellFormed()))]

/**
 * What a slug change of an entry that was published adds to its batch: the new path is no longer redirected, the rows to the old
 * path point to the new one, and the old path redirects to it with 301. An entry never published, and an old path another live
 * entry holds, change no row.
 */
export function slugRedirects(write: EntryWrite, from: string, to: string): SqlFragment[] {
  const target = asTarget(to)
  if (from.length > FROM_MAX || redirectRowProblem(target, 301)) return []
  const { tenant, now } = write
  const moved = (bind: Bind) =>
    `${written(bind, "e", write)} AND e.published_at <= ${bind(now)} AND NOT EXISTS (SELECT 1 FROM cms_entries o WHERE o.tenant_id = ${bind(tenant)} AND o.path = ${bind(from)} AND ${live(bind, "o", now)})`
  const when = (bind: Bind) => `EXISTS (SELECT 1 FROM cms_entries e WHERE ${moved(bind)})`
  return [
    statement(
      (bind) =>
        `DELETE FROM cms_redirects WHERE tenant_id = ${bind(tenant)} AND from_path = ${bind(to)} AND to_path IN (${targetsOf(from).map(bind).join(", ")}) AND ${when(bind)}`,
    ),
    statement(
      (bind) =>
        `UPDATE cms_redirects SET to_path = ${bind(target)} WHERE tenant_id = ${bind(tenant)} AND to_path IN (${targetsOf(from).map(bind).join(", ")}) AND ${when(bind)}`,
    ),
    statement((bind, dialect) => {
      const set =
        dialect === "mysql"
          ? "ON DUPLICATE KEY UPDATE to_path = VALUES(to_path), status = VALUES(status), source = VALUES(source), created_at = VALUES(created_at)"
          : "ON CONFLICT (tenant_id, from_path) DO UPDATE SET to_path = excluded.to_path, status = excluded.status, source = excluded.source, created_at = excluded.created_at"
      return `INSERT INTO cms_redirects (tenant_id, from_path, to_path, status, source, created_at) SELECT e.tenant_id, ${bindAs(bind, dialect, from, "text")}, ${bindAs(bind, dialect, target, "text")}, 301, 'slug', ${bindAs(bind, dialect, now, "timestamptz")} FROM cms_entries e WHERE ${moved(bind)} ${set}`
    }),
  ]
}

const bad = (message: string) => createError({ status: 400, message })

/** The path a manual redirect answers, decoded as an entry's path is written, or a 400. */
function fromPath(from: unknown): string {
  const path = typeof from === "string" && /^\/(?![/\\])[^?#]*$/.test(from) ? decodedPath(from) : undefined
  if (path === undefined || /[\x00-\x1f\x7f]/.test(path) || path.length > FROM_MAX)
    throw bad(
      `from must be a path on this site, one "/" first, at most ${FROM_MAX} characters, without a query or fragment (got ${JSON.stringify(from)})`,
    )
  return path
}

/** The path of a target, without its query and fragment, as `from_path` holds it. */
const pathOfTarget = (to: string) => decodedPath(to.replace(/[?#].*$/s, ""))

/**
 * A manual redirect, over one the path has already. A path a live entry holds is refused with 409, and so is a redirect that comes
 * back to its own path; a chain is collapsed: the new row goes to the end of it, and the rows to its path go there too.
 */
export async function saveRedirect(
  { db, tenant, now = new Date() }: { db: Database; tenant: string; now?: Date },
  input: { from: unknown; to: unknown; status?: unknown },
): Promise<{ from: string; to: string; status: number }> {
  const from = fromPath(input.from)
  const problem = redirectRowProblem(input.to, input.status ?? 301)
  if (problem) throw bad(problem.replace("to_path", "to"))
  const status = Number(input.status ?? 301)
  const entry = await db.first<{ collection: string; id: string }>`${statement(
    (bind) =>
      `SELECT e.collection, e.id FROM cms_entries e WHERE e.tenant_id = ${bind(tenant)} AND e.path = ${bind(from)} AND ${live(bind, "e", now)} ORDER BY e.collection, e.id`,
  )}`
  if (entry)
    throw createError({
      status: 409,
      message: `${from} is the path of ${entry.collection}/${entry.id}; a redirect cannot hide it`,
    })
  let to = input.to as string
  let step = to
  let collapse = true
  const seen = new Set([from])
  for (;;) {
    const path = pathOfTarget(step)
    if (seen.has(path))
      throw createError({ status: 409, message: `a redirect from ${from} to ${input.to as string} would loop` })
    seen.add(path)
    const next = await db.first<{
      to_path: string
    }>`SELECT to_path FROM cms_redirects WHERE tenant_id = ${tenant} AND from_path = ${path}`
    if (!next) break
    // A target with a query or a fragment of its own keeps them, so it is followed for a loop but not replaced.
    collapse &&= !/[?#]/.test(step)
    step = next.to_path
    if (collapse) to = step
  }
  const [plain, encoded] = targetsOf(from)
  await db.batch([
    db.run`DELETE FROM cms_redirects WHERE tenant_id = ${tenant} AND from_path = ${from}`,
    db.run`INSERT INTO cms_redirects (tenant_id, from_path, to_path, status, source, created_at) VALUES (${tenant}, ${from}, ${to}, ${status}, 'manual', ${now})`,
    db.run`UPDATE cms_redirects SET to_path = ${to} WHERE tenant_id = ${tenant} AND to_path IN (${plain!}, ${encoded!})`,
  ])
  return { from, to, status }
}

/** Deletes the redirect from a path; 404 without one. */
export async function deleteRedirect(
  { db, tenant }: { db: Database; tenant: string },
  from: unknown,
): Promise<{ from: string }> {
  if (typeof from !== "string") throw bad(`from must be the path of a redirect (got ${JSON.stringify(from)})`)
  const written = await db.run`DELETE FROM cms_redirects WHERE tenant_id = ${tenant} AND from_path = ${from}`
  if (written.changes === 0)
    throw createError({ status: 404, message: `no redirect from ${JSON.stringify(from)} on this site` })
  return { from }
}

/** One page of the redirects of `tenant`, by `from`; the cursor of the next is the last `from` of this one. */
export async function listRedirects(
  db: Database,
  tenant: string,
  after: string = "",
): Promise<{ items: AdminRedirect[]; nextCursor: string | null }> {
  const rows = await db.sql<{
    from_path: string
    to_path: string
    status: number | string
    source: AdminRedirect["source"]
    created_at: unknown
  }>`${statement(
    (bind) =>
      `SELECT from_path, to_path, status, source, created_at FROM cms_redirects WHERE tenant_id = ${bind(tenant)} AND from_path > ${bind(after)} ORDER BY from_path LIMIT ${REDIRECT_PAGE + 1}`,
  )}`
  const items = rows.slice(0, REDIRECT_PAGE).map((row) => ({
    from: row.from_path,
    to: row.to_path,
    status: Number(row.status),
    source: row.source,
    createdAt: iso(row.created_at)!,
  }))
  return { items, nextCursor: rows.length > REDIRECT_PAGE ? items.at(-1)!.from : null }
}
