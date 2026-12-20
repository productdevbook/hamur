import type { Database } from "@hamur/db"
import { createError, type CursorPage, type HamurEvent } from "hamur/server"
import { entryRef } from "../menus.ts"
import { iso, readJson, statement, timeOf } from "../publish.ts"
import { sharedOf } from "../shared.ts"
import { allow } from "./access.ts"
import { decodeCursor, encodeCursor } from "./entries.ts"
import { knownUsers } from "./invites.ts"
import { isPlatform, onBaseHost } from "./platform.ts"
import type { AdminDeps } from "./types.ts"

/** The rows one page of the log holds. */
export const AUDIT_PAGE = 50

/** A user a row names, with the name and the email the file of `cms.users` gives; neither for one it does not know. */
export interface AuditUser {
  id: string
  name?: string
  email?: string
}

/** A row of the audit log of a site. */
export interface AuditRow {
  id: string
  at: string
  action: string
  /** Who did it; `null` for a task, such as `cms:due`, and for what no member of the site did. */
  user: AuditUser | null
  /** The entry, as `posts/a`; `another entry` for one the user may not read. */
  entry: string | null
  /** The collection a change of the collection itself names. */
  collection: string | null
  /** The id of a file of the media library. */
  media: string | null
  version: number | null
  /** The member a change of a role or a removal names. */
  member?: AuditUser
  detail: Record<string, unknown> | null
}

export interface AuditQuery {
  user?: string
  /** `<collection>/<id>`. */
  entry?: string
  action?: string
  cursor?: string
}

type StoredAudit = {
  id: string
  at: unknown
  user_id: string | null
  action: string
  collection: string | null
  entry_id: string | null
  version: number | string | null
  detail: unknown
}

const hidden = "another entry"

const bad = (message: string) => createError({ status: 400, message })

/** Whether the user may be told of the entry: one that is gone has no draft to keep from anyone. */
const mayName = (event: HamurEvent, tenant: string, entry: { collection: string; id: string }): Promise<boolean> =>
  allow(event, tenant, "Cms::readDrafts", entry).then(
    () => true,
    (error: { status?: number }) => {
      if (error.status === 404) return true
      if (error.status === 403) return false
      throw error
    },
  )

/** The query string of the log; an empty filter is none. */
export function auditQuery(params: URLSearchParams): AuditQuery {
  const query: AuditQuery = {}
  for (const key of ["user", "entry", "action", "cursor"] as const) {
    const value = params.get(key)
    if (value !== null && value !== "") query[key] = value
  }
  return query
}

/**
 * One page of the audit log of the request's site, the newest first, of one user, one entry or one action when the query names it. On the
 * base site the rows that name other sites are for the platform role.
 */
export async function listAudit(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  query: AuditQuery,
): Promise<CursorPage<AuditRow>> {
  const [db, tenant] = [deps.db(), deps.tenant(event)]
  const after = query.cursor === undefined ? undefined : decodeCursor(query.cursor)
  if (after?.at === null) throw bad("cursor must be a cursor this API returned")
  const entry = query.entry === undefined ? undefined : entryRef(query.entry)
  if (query.entry !== undefined && !entry)
    throw bad(`entry must be a collection and an id, such as posts/a (got ${JSON.stringify(query.entry)})`)
  if (entry && !(await mayName(event, tenant, entry))) throw createError({ status: 403 })
  const keepsSites = onBaseHost(event, deps) && !(await isPlatform(deps, user))
  const read = async (from: Database) => {
    const rows = await from.sql<StoredAudit>`${statement((bind) => {
      const where = [`tenant_id = ${bind(tenant)}`]
      if (keepsSites) where.push("action <> 'platform'")
      if (query.user !== undefined) where.push(`user_id = ${bind(query.user)}`)
      if (query.action !== undefined) where.push(`action = ${bind(query.action)}`)
      if (entry) where.push(`collection = ${bind(entry.collection)}`, `entry_id = ${bind(entry.id)}`)
      if (after) {
        const at = new Date(after.at!)
        where.push(`(at < ${bind(at)} OR (at = ${bind(at)} AND id < ${bind(after.id)}))`)
      }
      return `SELECT id, at, user_id, action, collection, entry_id, version, detail FROM cms_audit WHERE ${where.join(" AND ")} ORDER BY at DESC, id DESC LIMIT ${AUDIT_PAGE + 1}`
    })}`
    return rows.map((row) => ({
      ...row,
      detail: readJson(from.dialect, row.detail ?? null) as Record<string, unknown> | null,
    }))
  }
  const found = await Promise.all([...new Set([db, sharedOf(db)])].map(read))
  const rows =
    found.length === 1
      ? found[0]!
      : found.flat().sort((one, two) => timeOf(two.at) - timeOf(one.at) || (one.id < two.id ? 1 : -1))
  const page = rows.slice(0, AUDIT_PAGE)
  const entries = new Map<string, { collection: string; id: string }>()
  for (const { collection, entry_id } of page)
    if (collection !== null && entry_id !== null) entries.set(`${collection}/${entry_id}`, { collection, id: entry_id })
  const named = new Set<string>()
  await Promise.all(
    [...entries].map(async ([name, one]) => void ((await mayName(event, tenant, one)) && named.add(name))),
  )
  const memberOf = ({ action, detail }: (typeof page)[number]) =>
    (action === "role" || action === "remove") && typeof detail?.user === "string" ? detail.user : undefined
  const ids = page.flatMap((row) => [row.user_id, memberOf(row)]).filter((id) => typeof id === "string")
  const known = await knownUsers(deps, [...new Set(ids)])
  const person = (id: string): AuditUser => {
    const { name, email } = known.get(id) ?? {}
    return { id, ...(name === undefined ? {} : { name }), ...(email === undefined ? {} : { email }) }
  }
  const last = page.at(-1)
  return {
    items: page.map((row): AuditRow => {
      const { collection, entry_id: id } = row
      const name = collection !== null && id !== null ? `${collection}/${id}` : null
      const member = memberOf(row)
      return {
        id: row.id,
        at: iso(row.at)!,
        action: row.action,
        user: row.user_id === null ? null : person(row.user_id),
        entry: name === null || named.has(name) ? name : hidden,
        collection: id === null ? collection : null,
        media: collection === null ? id : null,
        version: row.version === null ? null : Number(row.version),
        ...(member === undefined ? {} : { member: person(member) }),
        detail: row.detail,
      }
    }),
    nextCursor: rows.length > AUDIT_PAGE && last ? encodeCursor(iso(last.at), last.id) : null,
  }
}
