import type { Database } from "@hamur/db"
import type { ContentEntry } from "@hamur/content"
import { useLogger, type HamurEvent } from "hamur/server"
import { clearMemo } from "hamur/server/internal"
import { DEFAULT_TIME_ZONE, zonedText } from "../../time-zone.ts"
import { mailFromOf } from "../keys.ts"
import { entryState, iso, readJson, statement, type EntryReview } from "../publish.ts"
import type { ReviewNotice } from "../review-notice.ts"
import { userMay } from "./access.ts"
import { readEntry } from "./entries.ts"
import { knownUsers } from "./invites.ts"
import { storedSettings, timeZoneOf } from "./settings.ts"
import { urlOf } from "./shell.ts"
import type { AdminDeps } from "./types.ts"

/** The most members one ask for a review is told to. */
export const REVIEWERS = 50

/** The review of a draft, as the editor shows it. */
export interface AdminReview {
  state: EntryReview
  /** Who asked for it, or sent the entry back. */
  by: { id: string; name?: string } | null
  at: string | null
  /** What the editor who sent it back wrote. */
  note?: string
}

/** An entry of the request's site, with the file entries of a collection of files and rows. */
export interface ReviewedEntry {
  tenant: string
  collection: string
  id: string
  files?: readonly ContentEntry[] | undefined
}

const ACTION = { requested: "review", changes: "changes" } as const

/** The newest audit row of `action` on the entry. */
const lastOf = (db: Database, { tenant, collection, id }: ReviewedEntry, action: string) =>
  db.first<{ user_id: string | null; at: unknown; detail: unknown }>`${statement(
    (bind) =>
      `SELECT user_id, at, detail FROM cms_audit WHERE tenant_id = ${bind(tenant)} AND collection = ${bind(collection)} AND entry_id = ${bind(id)} AND action = ${bind(action)} ORDER BY at DESC, version DESC LIMIT 1`,
  )}`

/** The review of the entry, `null` while it has none. */
export async function readReview(deps: AdminDeps, entry: ReviewedEntry): Promise<AdminReview | null> {
  const db = deps.db()
  const state = (await entryState(db, entry.tenant, entry.collection, entry.id))?.review
  if (!state) return null
  const last = await lastOf(db, entry, ACTION[state])
  const by = last?.user_id ?? null
  const name = by === null ? undefined : (await knownUsers(deps, [by])).get(by)?.name
  const { note } = (readJson(db.dialect, last?.detail ?? null) ?? {}) as { note?: string }
  return {
    state,
    by: by === null ? null : { id: by, ...(name === undefined ? {} : { name }) },
    at: iso(last?.at),
    ...(note === undefined ? {} : { note }),
  }
}

/** Who is told: for an ask the members who may publish the entry, else the one who asked last, while they may read it. */
async function toldOf(
  event: HamurEvent,
  db: Database,
  user: string,
  kind: ReviewNotice["kind"],
  entry: ReviewedEntry,
): Promise<string[]> {
  const { tenant } = entry
  if (kind !== "requested") {
    const asker = (await lastOf(db, entry, ACTION.requested))?.user_id
    return asker && asker !== user && (await userMay(event, tenant, asker, "Cms::readDrafts", entry)) ? [asker] : []
  }
  const members = await db.sql<{ user_id: string }>`${statement(
    (bind) =>
      `SELECT user_id FROM cms_memberships WHERE tenant_id = ${bind(tenant)} AND user_id <> ${bind(user)} ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'editor' THEN 1 WHEN 'author' THEN 2 ELSE 3 END, created_at, user_id LIMIT ${REVIEWERS}`,
  )}`
  const may = await Promise.all(members.map((member) => userMay(event, tenant, member.user_id, "Cms::publish", entry)))
  return members.filter((_, index) => may[index]).map((member) => member.user_id)
}

/** Tells of a review that `user` asked, approved or sent back, once the write is committed; a failure is logged and the write stands. */
export async function tellReview(
  event: HamurEvent,
  deps: AdminDeps,
  user: string,
  entry: ReviewedEntry,
  {
    kind,
    version,
    note,
    publishAt,
  }: Pick<ReviewNotice, "kind" | "version" | "note"> & { publishAt?: Date | undefined },
): Promise<void> {
  if (!deps.tellReview) return
  const { tenant, collection, id, files } = entry
  try {
    clearMemo(event)
    const db = deps.db()
    const told = await toldOf(event, db, user, kind, entry)
    if (!told.length) return
    const [known, read, { settings }] = await Promise.all([
      knownUsers(deps, [...told, user]),
      readEntry(db, tenant, collection, id, files),
      storedSettings(db, tenant),
    ])
    const { origin, name: siteName } = deps.site(event)
    const title = read?.entry.data.title
    const name = known.get(user)?.name
    const from = mailFromOf(settings)
    const base = urlOf(deps.admin.baseURL, deps.admin.path)
    await deps.tellReview(
      told.map((one) => {
        const email = known.get(one)?.email
        return { type: "User", id: one, ...(email === undefined ? {} : { email }) }
      }),
      {
        kind,
        site: tenant,
        siteName,
        collection,
        id,
        version,
        title: typeof title === "string" && title !== "" ? title : id,
        by: { id: user, ...(name === undefined ? {} : { name }) },
        ...(note === undefined ? {} : { note }),
        ...(publishAt ? { publishAt: zonedText(publishAt, timeZoneOf(settings) ?? DEFAULT_TIME_ZONE) } : {}),
        ...(origin === undefined
          ? {}
          : { url: `${origin}${base}/c/${encodeURIComponent(collection)}/${encodeURIComponent(id)}` }),
        ...(from === undefined ? {} : { from }),
      },
      { id: JSON.stringify([tenant, collection, id, version, kind]) },
    )
  } catch (error) {
    useLogger()
      .child({ name: "cms" })
      .error(error, `cms: the review of ${collection}/${id} of ${tenant} was written but nobody was told`)
  }
}
