import { createError, createEventStream, presence, type HamurEvent } from "hamur/server"
import { presenceMembers, sha256Hex } from "hamur/server/internal"
import { tenantTopic } from "../keys.ts"
import { sameField } from "../../same-field.ts"
import { withoutSlash } from "../paths.ts"
import { iso, type EntryEdit } from "../publish.ts"
import type { StoredEntry } from "./entries.ts"
import { knownUsers } from "./invites.ts"
import type { AdminDeps } from "./types.ts"

/**
 * How long one stream of `POST c/<collection>/<id>/presence` lasts. The editor opens the next one before, which asks the session and the
 * policies again, so a tab that went without a word, or a member whose rights ended, holds nothing for longer.
 */
export const PRESENCE_LIFE = 45_000
/** A field whose holder stored nothing for this long is held no more: the next member who edits it takes it. */
export const HOLD_LIFE = 15 * 60_000

/** Another member who has the entry open, and the fields they hold: keys of `data`, `body` and `path`. */
export interface EntryEditor {
  name: string
  fields: string[]
}

/** What each event of the stream carries: the other members, and the fields this tab holds. */
export interface EntryPresence {
  others: EntryEditor[]
  holds: string[]
}

interface EntryKey {
  tenant: string
  collection: string
  id: string
}

/** A tab with the entry open, and the fields it claims, each with when its user took it or last stored the entry since. */
interface EntryTab {
  id: string
  user: string
  name: string
  claims: Array<[field: string, at: number]>
}

/** The longest topic `presence` takes. */
const MAX_TOPIC = 256

async function topicOf({ tenant, collection, id }: EntryKey): Promise<string> {
  const topic = tenantTopic(tenant, collection, id)
  return topic.length <= MAX_TOPIC ? topic : tenantTopic(tenant, await sha256Hex(topic))
}

const tabsOf = (members: ReadonlyArray<{ id: string; data?: unknown }>): EntryTab[] =>
  members.map(({ id, data }) => ({ ...(data as Omit<EntryTab, "id">), id }))

/** The tab that holds each field: of several that claim it, the one whose user took it first. */
function holdersOf(tabs: readonly EntryTab[]): Map<string, EntryTab> {
  const since = Date.now() - HOLD_LIFE
  const claims = tabs.flatMap((tab) => tab.claims.map(([field, at]) => ({ field, at, tab })))
  const holders = new Map<string, EntryTab>()
  for (const { field, at, tab } of claims.sort((a, b) => a.at - b.at || (a.tab.id < b.tab.id ? -1 : 1)))
    if (at > since && !holders.has(field)) holders.set(field, tab)
  return holders
}

function presenceFor(user: string, own: string, tabs: readonly EntryTab[]): EntryPresence {
  const holders = holdersOf(tabs)
  const others = new Map<string, EntryEditor>()
  for (const { user: other, name } of tabs)
    if (other !== user && !others.has(other))
      others.set(other, {
        name,
        fields: [...holders].filter(([, holder]) => holder.user === other).map(([field]) => field),
      })
  const claims = tabs.find(({ id }) => id === own)?.claims ?? []
  return {
    others: [...others.values()],
    holds: claims.flatMap(([field]) => (holders.get(field)?.user === user ? field : [])),
  }
}

/** Yields who has the entry open, at once and on every change, while `tab` is one of them. */
async function* listen(topic: string, { id, ...data }: EntryTab, signal: AbortSignal) {
  const stop = new AbortController()
  const end = () => stop.abort()
  const timer = setTimeout(end, PRESENCE_LIFE)
  signal.addEventListener("abort", end, { once: true })
  if (signal.aborted) end()
  try {
    let isFirst = true
    for await (const members of presence(topic, { id, data }, { signal: stop.signal })) {
      // The first list of a topic this instance did not have yet is without the members of the others.
      const all = isFirst ? await presenceMembers(topic).catch(() => undefined) : undefined
      isFirst = false
      yield { data: presenceFor(data.user, id, tabsOf(all ?? members)) }
    }
  } finally {
    clearTimeout(timer)
    signal.removeEventListener("abort", end)
    end()
  }
}

/** When `user` last stored the entry, 0 for never. */
async function lastSave(deps: AdminDeps, { tenant, collection, id }: EntryKey, user: string): Promise<number> {
  const [row] = await deps.db().sql<{
    at: string | Date | null
  }>`SELECT MAX(created_at) AS at FROM cms_revisions WHERE tenant_id = ${tenant} AND collection = ${collection} AND entry_id = ${id} AND author = ${user}`
  return row?.at ? Date.parse(iso(row.at)!) : 0
}

/**
 * The event stream of who has the entry open, with `user` one of them who holds `fields`, but those another member holds already. 204 where
 * no list is kept, on a preset without sockets; 503 while it cannot be read.
 */
export async function joinEntry(
  event: HamurEvent,
  deps: AdminDeps,
  entry: EntryKey,
  user: string,
  fields: readonly string[],
): Promise<Response> {
  const topic = await topicOf(entry)
  const members = await presenceMembers(topic)
  if (!members) return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } })
  const tabs = tabsOf(members)
  const holders = holdersOf(tabs)
  const now = Date.now()
  const own = new Map<string, number>()
  for (const tab of tabs)
    if (tab.user === user) for (const [field, at] of tab.claims) own.set(field, Math.max(at, own.get(field) ?? 0))
  let saved: number | undefined
  const claims: EntryTab["claims"] = []
  for (const field of new Set(fields)) {
    if ((holders.get(field)?.user ?? user) !== user) continue
    const at = own.get(field) ?? now
    const isEnding = now - at > HOLD_LIFE - PRESENCE_LIFE
    if (isEnding) saved ??= await lastSave(deps, entry, user)
    claims.push([field, isEnding ? Math.max(at, saved!) : at])
  }
  const name = (await knownUsers(deps, [user])).get(user)?.name || user
  const tab: EntryTab = { id: crypto.randomUUID(), user, name, claims }
  const response = createEventStream(event, (signal) => listen(topic, tab, signal))
  response.headers.set("cache-control", "private, no-store")
  return response
}

function* changedFields({ data, body, path }: EntryEdit, { entry }: StoredEntry): Generator<string> {
  if (data)
    for (const field of new Set([...Object.keys(data), ...Object.keys(entry.data)]))
      if (!sameField(data[field], entry.data[field])) yield field
  if (body !== undefined && !sameField(body, entry.body)) yield "body"
  if (path !== undefined && (path === null ? null : withoutSlash(path)) !== entry.path) yield "path"
}

/**
 * Throws the 409 of a save by `user` that changes a field another member holds. Nothing is refused where the list cannot be read: the
 * version of the entry is what keeps a save from writing over another.
 */
export async function refuseHeld(
  entry: EntryKey,
  user: string | null | undefined,
  edit: EntryEdit,
  read: () => Promise<StoredEntry | undefined>,
): Promise<void> {
  const members = await presenceMembers(await topicOf(entry)).catch(() => undefined)
  const held = [...holdersOf(tabsOf(members ?? []))].filter(([, holder]) => holder.user !== user)
  if (!held.length) return
  const stored = await read()
  if (!stored || stored.version !== edit.version) return
  const holders = new Map(held)
  for (const field of changedFields(edit, stored)) {
    const holder = holders.get(field)
    if (holder)
      throw createError({ status: 409, message: `${JSON.stringify(field)} is being edited by ${holder.name}` })
  }
}
