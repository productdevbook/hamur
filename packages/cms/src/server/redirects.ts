import { createError, type SqlFragment } from "hamur/server"
import type { Database } from "@hamur/db"
import { live } from "./live.ts"
import { entryAt } from "./entry-at.ts"
import type { Pages } from "./locales.ts"
import { fileEntryPlace, type MixedFiles } from "./mixed-files.ts"
import { bindAs, bindJson, iso, statement, type Bind } from "./publish.ts"
import { decodedPath, partsOf, resolvedPath, withoutSlash } from "./paths.ts"
import { redirectTargetOf } from "./request.ts"

/** The rows one page of the admin's list holds. */
export const REDIRECT_PAGE = 50

/** The longest `from_path` every database of the CMS holds. */
const FROM_MAX = 512

/** The times a save of a redirect runs again after another save came first. */
const SAVE_TRIES = 5

/** A row of `cms_redirects` as the admin lists it. */
export interface AdminRedirect {
  from: string
  /** The target of a `manual` row; where the page of the entry a `slug` row follows is, `null` while that entry is not live. */
  to: string | null
  status: number
  source: "slug" | "manual"
  /** The entry a `slug` row follows, as `posts/a`; `null` too for one the user may not read. */
  entry: string | null
  /**
   * The live entry that holds `from`, or the output there, while which the row does not answer; `another entry` for one the user may not
   * read.
   */
  heldBy: string | null
  createdAt: string
}

/** The write of an entry whose batch a slug change's redirect is part of. */
export interface EntryWrite {
  tenant: string
  collection: string
  id: string
  writeId: string
  now: Date
}

/** A path visitors read an entry at before a write moved it, and the entry's locale: its row's path while the row is live, its file's while it is not. */
export interface LeftPath {
  path: string
  locale: string
  heldBy: "row" | "file"
}

/**
 * The redirect from the path an entry leaves to the entry itself, part of the write's batch: only when visitors read the entry there
 * at that moment, which the written row still tells, as the write changes nothing that makes a row live. A hand-made redirect of the
 * path stays; one that follows another entry gives way.
 */
export function slugRedirect(
  { tenant, collection, id, writeId, now }: EntryWrite,
  { path, heldBy }: LeftPath,
): SqlFragment[] {
  if (path.length > FROM_MAX) return []
  return [
    statement((bind, dialect) => {
      const from = bindAs(bind, dialect, path, "text")
      const at = bindAs(bind, dialect, now, "timestamptz")
      const where = `e.tenant_id = ${bind(tenant)} AND e.collection = ${bind(collection)} AND e.id = ${bind(id)} AND e.write_id = ${bind(writeId)} AND ${heldBy === "file" ? `NOT (${live(bind, "e", now, { hidden: true })})` : live(bind, "e", now)}`
      const followed = ["collection", "entry_id", "created_at"]
      const conflict =
        dialect === "mysql"
          ? `ON DUPLICATE KEY UPDATE ${followed.map((name) => `${name} = IF(cms_redirects.source = 'slug', VALUES(${name}), cms_redirects.${name})`).join(", ")}`
          : `ON CONFLICT (tenant_id, from_path) DO UPDATE SET ${followed.map((name) => `${name} = excluded.${name}`).join(", ")} WHERE cms_redirects.source = 'slug'`
      return `INSERT INTO cms_redirects (tenant_id, from_path, source, collection, entry_id, status, created_at) SELECT e.tenant_id, ${from}, 'slug', e.collection, e.id, 301, ${at} FROM cms_entries e WHERE ${where} ${conflict}`
    }),
  ]
}

const bad = (message: string) => createError({ status: 400, message })

const FROM = /^\/(?![/\\])[^?#]*$/

/** The path a manual redirect answers, resolved and decoded as an entry's path is written, or a 400. */
function fromPath(from: unknown): string {
  const resolved = typeof from === "string" && FROM.test(from) ? resolvedPath(from) : undefined
  const path = resolved !== undefined && FROM.test(resolved) ? decodedPath(resolved) : undefined
  if (path === undefined || /[\x00-\x1f\x7f]/.test(path) || path.length > FROM_MAX)
    throw bad(
      `from must be a path on this site, one "/" first, at most ${FROM_MAX} characters, without a query or fragment (got ${JSON.stringify(from)})`,
    )
  return path
}

/** A site whose redirects are written; `files` are its collections of files and rows. */
export interface RedirectSite {
  db: Database
  tenant: string
  /** The user of the audit row. */
  user?: string
  now?: Date
  files?: MixedFiles
  /** The pages of the entries in their locales; left out, they are at the paths as stored. */
  pages?: Pages
  /** The output of the site at a path, such as `a feed`. */
  outputAt?(path: string): Promise<string | undefined>
}

interface EntryId {
  collection: string
  id: string
}

const named = ({ collection, id }: EntryId) => `${collection}/${id}`

const AS_STORED: Pages = {
  at: async (path) => ({ path, origin: "" }),
  storedFor: async (path) => [path],
}

/** The live entry that holds `path`, or the output there. */
async function holderOf(
  { db, tenant, files, pages = AS_STORED, outputAt }: RedirectSite,
  path: string,
  now: Date,
): Promise<{ entry: EntryId; output?: undefined } | { entry?: undefined; output: string } | undefined> {
  const entry = await entryAt({ db, tenant, files, pages, now }, [path], { anywhere: true })
  if (entry) return { entry: { collection: entry.collection, id: entry.id } }
  const output = await outputAt?.(path)
  return output === undefined ? undefined : { output }
}

/** Whether the hand-made rows lead from `to` back to `from`, those that do not answer now too: they answer again when an entry leaves. */
async function loops(db: Database, tenant: string, from: string, to: string): Promise<boolean> {
  const seen = new Set<string>()
  for (let target: string | undefined = to; target !== undefined;) {
    const raw: string = partsOf(target).path
    const path = decodedPath(raw)
    if (path === from || raw === from) return true
    if (seen.has(path)) return false
    seen.add(path)
    const next: { to_path: string } | undefined = await db.first<{
      to_path: string
    }>`SELECT to_path FROM cms_redirects WHERE tenant_id = ${tenant} AND from_path IN (${raw}, ${path}) AND source = 'manual' ORDER BY CASE WHEN from_path = ${raw} THEN 0 ELSE 1 END`
    target = next?.to_path
  }
  return false
}

/** The audit row of a change of the redirect from `from`, for the row of `table` that `where` finds. */
const audited = (
  { tenant, user, now = new Date() }: Pick<RedirectSite, "tenant" | "user" | "now">,
  { from, change }: { from: string; change: "save" | "delete" },
  table: "cms_redirects" | "cms_redirect_sets",
  where: (bind: Bind) => string,
): SqlFragment =>
  statement((bind, dialect) => {
    const columns = [
      "tenant_id",
      bindAs(bind, dialect, crypto.randomUUID(), "text"),
      bindAs(bind, dialect, now, "timestamptz"),
      bindAs(bind, dialect, user ?? null, "text"),
      "'redirect'",
      bindJson(bind, dialect, { from, change }),
    ]
    return `INSERT INTO cms_audit (tenant_id, id, at, user_id, action, detail) SELECT ${columns.join(", ")} FROM ${table} WHERE tenant_id = ${bind(tenant)} AND ${where(bind)}`
  })

/**
 * A hand-made redirect, over any row of the path; its paths are stored as a browser asks for them, without a slash at their end. One from the path of a live entry or an output is refused with 409, and so is
 * one that leads back to its own path: the rows walked are the site's `cms_redirect_sets` version, which the batch takes, so a save
 * that another one beat writes nothing and walks again. With `keep` a row that is there stays, the answer has its status, and one that leads elsewhere is a 409.
 */
export async function saveRedirect(
  site: RedirectSite,
  input: { from: unknown; to: unknown; status?: unknown },
  { keep = false }: { keep?: boolean } = {},
): Promise<{ from: string; to: string; status: number }> {
  const { db, tenant, now = new Date() } = site
  const from = fromPath(input.from)
  const target = redirectTargetOf(input.to, input.status ?? 301)
  if ("problem" in target) throw bad(target.problem.replace("to_path", "to"))
  const { to } = target
  const status = Number(input.status ?? 301)
  const holder = await holderOf(site, from, now)
  if (holder !== undefined)
    throw createError({
      status: 409,
      message: `${from} is the path of ${holder.output ?? "a live entry"}; a redirect cannot hide it`,
    })
  /** The status of the row that is there when it leads to `to`; throws the 409 of another. */
  const statusThere = async (): Promise<number | undefined> => {
    const row = await db.first<{
      to_path: string | null
      status: number | string
    }>`SELECT to_path, status FROM cms_redirects WHERE tenant_id = ${tenant} AND from_path = ${from}`
    if (!row) return undefined
    if (row.to_path === to) return Number(row.status)
    throw createError({ status: 409, message: `${from} has a redirect already, which stays as it is` })
  }
  for (let attempt = 0; attempt < SAVE_TRIES; attempt++) {
    const set = await db.first<{
      version: number | string
    }>`SELECT version FROM cms_redirect_sets WHERE tenant_id = ${tenant}`
    const version = Number(set?.version ?? 0)
    const there = keep ? await statusThere() : undefined
    if (there !== undefined) return { from, to, status: there }
    if (await loops(db, tenant, from, to))
      throw createError({ status: 409, message: `a redirect from ${from} to ${input.to as string} would loop` })
    const writeId = crypto.randomUUID()
    const row = statement((bind, dialect) => {
      const text = (value: string) => bindAs(bind, dialect, value, "text")
      const selected = `${text(from)}, ${text(to)}, ${status}, 'manual', NULL, NULL, ${bindAs(bind, dialect, now, "timestamptz")}`
      const columns = keep ? ["from_path"] : ["to_path", "status", "source", "collection", "entry_id", "created_at"]
      const conflict =
        dialect === "mysql"
          ? `ON DUPLICATE KEY UPDATE ${columns.map((name) => `${name} = VALUES(${name})`).join(", ")}`
          : `ON CONFLICT (tenant_id, from_path) DO UPDATE SET ${columns.map((name) => `${name} = excluded.${name}`).join(", ")}`
      return `INSERT INTO cms_redirects (tenant_id, from_path, to_path, status, source, collection, entry_id, created_at) SELECT tenant_id, ${selected} FROM cms_redirect_sets WHERE tenant_id = ${bind(tenant)} AND write_id = ${bind(writeId)} ${conflict}`
    })
    // On MySQL this insert takes the row exclusively; INSERT IGNORE would share it, and two saves would deadlock at the UPDATE.
    const first = statement(
      (bind, dialect) =>
        `INSERT INTO cms_redirect_sets (tenant_id, version) VALUES (${bind(tenant)}, 0) ${dialect === "mysql" ? "ON DUPLICATE KEY UPDATE tenant_id = VALUES(tenant_id)" : "ON CONFLICT DO NOTHING"}`,
    )
    const [, taken] = await db.batch([
      db.run`${first}`,
      db.run`UPDATE cms_redirect_sets SET version = version + 1, write_id = ${writeId} WHERE tenant_id = ${tenant} AND version = ${version}`,
      db.run`${row}`,
      db.run`${audited(site, { from, change: "save" }, "cms_redirect_sets", (bind) => `write_id = ${bind(writeId)}${keep ? ` AND EXISTS (SELECT 1 FROM cms_redirects r WHERE r.tenant_id = ${bind(tenant)} AND r.from_path = ${bind(from)} AND r.source = 'manual')` : ""}`)}`,
    ])
    if (taken.changes > 0) {
      // A slug change writes its row without the set's version, so one may have come between the two reads.
      return { from, to, status: (keep ? await statusThere() : undefined) ?? status }
    }
  }
  throw createError({
    status: 409,
    message: "The redirects of this site changed while this one was saved. Save it again.",
  })
}

/** Deletes the redirect from a path; 404 without one. */
export async function deleteRedirect(
  site: Pick<RedirectSite, "db" | "tenant" | "user" | "now">,
  from: unknown,
): Promise<{ from: string }> {
  const { db, tenant } = site
  if (typeof from !== "string") throw bad(`from must be the path of a redirect (got ${JSON.stringify(from)})`)
  const path = withoutSlash(from)
  // Of two deletes at once the second waits here and finds no row, so it writes no audit row.
  const [, , written] = await db.batch([
    db.run`UPDATE cms_redirects SET status = status WHERE tenant_id = ${tenant} AND from_path = ${path}`,
    db.run`${audited(site, { from: path, change: "delete" }, "cms_redirects", (bind) => `from_path = ${bind(path)}`)}`,
    db.run`DELETE FROM cms_redirects WHERE tenant_id = ${tenant} AND from_path = ${path}`,
  ])
  if (written.changes === 0)
    throw createError({ status: 404, message: `no redirect from ${JSON.stringify(from)} on this site` })
  return { from }
}

/**
 * One page of the redirects of the site, by `from`; the cursor of the next is the last `from` of this one. `readable`, asked once for the
 * page, answers which entries the user may read; no other is named.
 */
export async function listRedirects(
  site: RedirectSite,
  readable: (entries: readonly EntryId[]) => Promise<boolean[]>,
  after: string = "",
): Promise<{ items: AdminRedirect[]; nextCursor: string | null }> {
  const { db, tenant, files, pages = AS_STORED, now = new Date() } = site
  const rows = await db.sql<{
    from_path: string
    to_path: string | null
    status: number | string
    source: AdminRedirect["source"]
    collection: string | null
    entry_id: string | null
    entry_path: string | null
    entry_locale: string | null
    created_at: unknown
  }>`${statement(
    (bind) =>
      `SELECT r.from_path, r.to_path, r.status, r.source, r.collection, r.entry_id, t.path AS entry_path, t.locale AS entry_locale, r.created_at FROM cms_redirects r LEFT JOIN cms_entries t ON t.tenant_id = r.tenant_id AND t.collection = r.collection AND t.id = r.entry_id AND ${live(bind, "t", now)} WHERE r.tenant_id = ${bind(tenant)} AND r.from_path > ${bind(after)} ORDER BY r.from_path LIMIT ${REDIRECT_PAGE + 1}`,
  )}`
  const found: Array<{
    item: Omit<AdminRedirect, "entry" | "heldBy">
    follows: EntryId | undefined
    holder: Awaited<ReturnType<typeof holderOf>>
  }> = []
  for (const row of rows.slice(0, REDIRECT_PAGE)) {
    const follows = row.source === "slug" ? { collection: row.collection!, id: row.entry_id! } : undefined
    const held =
      follows && files ? await fileEntryPlace(db, tenant, files, follows.collection, follows.id, now) : undefined
    const entry =
      held === undefined && row.entry_path !== null
        ? { path: row.entry_path, locale: row.entry_locale ?? "" }
        : (held ?? null)
    const page = entry && (await pages.at(entry.path, entry.locale))
    found.push({
      item: {
        from: row.from_path,
        to: follows ? (page ? `${page.origin}${page.path}` : null) : row.to_path,
        status: Number(row.status),
        source: row.source,
        createdAt: iso(row.created_at)!,
      },
      follows,
      holder: await holderOf(site, row.from_path, now),
    })
  }
  const entries = new Map<string, EntryId>()
  for (const { follows, holder } of found)
    for (const entry of [follows, holder?.entry]) if (entry) entries.set(named(entry), entry)
  const allowed = entries.size ? await readable([...entries.values()]) : []
  const open = new Set([...entries.keys()].filter((_, index) => allowed[index]))
  const items = found.map(({ item, follows, holder }): AdminRedirect => {
    const [entry, other] = [follows, holder?.entry].map((one) => one && named(one))
    return {
      ...item,
      entry: entry !== undefined && open.has(entry) ? entry : null,
      heldBy: other === undefined ? (holder?.output ?? null) : open.has(other) ? other : "another entry",
    }
  })
  return { items, nextCursor: rows.length > REDIRECT_PAGE ? items.at(-1)!.from : null }
}
