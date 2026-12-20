import { createError, createEventStream, presence, type HamurEvent } from "hamur/server"
import { presenceMembers, sha256Hex } from "hamur/server/internal"
import { tenantTopic } from "../keys.ts"
import { same } from "../mixed.ts"
import { withoutSlash } from "../paths.ts"
import type { EntryEdit } from "../publish.ts"
import type { StoredEntry } from "./entries.ts"
import { knownUsers } from "./invites.ts"
import type { AdminDeps } from "./types.ts"

/**
 * How long one stream of `POST c/<collection>/<id>/presence` lasts. The editor opens the next one before, which asks the session and the
 * policies again, so a tab that went without a word, or a member whose rights ended, holds nothing for longer.
 */
export const PRESENCE_LIFE = 45_000

/** Another member who has the entry open, and the fields they hold: keys of `data`, `body` and `path`. */
export interface EntryEditor {
  name: string
  fields: string[]
}

/** What each event of the stream carries: the other members, and the field this tab holds. */
export interface EntryPresence {
  others: EntryEditor[]
  holds: string | null
}

interface EntryKey {
  tenant: string
  collection: string
  id: string
}

/** A tab with the entry open; `at` is when its user took `field`. */
interface EntryTab {
  id: string
  user: string
  name: string
  field?: string
  at: number
}

/** The longest topic `presence` takes. */
const MAX_TOPIC = 256

async function topicOf({ tenant, collection, id }: EntryKey): Promise<string> {
  const topic = tenantTopic(tenant, collection, id)
  return topic.length <= MAX_TOPIC ? topic : tenantTopic(tenant, await sha256Hex(topic))
}

const tabsOf = (members: ReadonlyArray<{ id: string; data?: unknown }>): EntryTab[] =>
  members.map(({ id, data }) => ({ ...(data as Omit<EntryTab, "id">), id }))

/** The tab that holds each field: of several that name it, the one whose user took it first. */
function holdersOf(tabs: readonly EntryTab[]): Map<string, EntryTab> {
  const holders = new Map<string, EntryTab>()
  for (const tab of [...tabs].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)))
    if (tab.field !== undefined && !holders.has(tab.field)) holders.set(tab.field, tab)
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
  const field = tabs.find(({ id }) => id === own)?.field
  return {
    others: [...others.values()],
    holds: field !== undefined && holders.get(field)?.user === user ? field : null,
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
    for await (const members of presence(topic, { id, data }, { signal: stop.signal }))
      yield { data: presenceFor(data.user, id, tabsOf(members)) }
  } finally {
    clearTimeout(timer)
    signal.removeEventListener("abort", end)
    end()
  }
}

/**
 * The event stream of who has the entry open, with `user` one of them who holds `field`, unless another member holds it already. 204 where
 * no list is kept: on a preset without sockets, and while it cannot be reached.
 */
export async function joinEntry(
  event: HamurEvent,
  deps: AdminDeps,
  entry: EntryKey,
  user: string,
  field: string | undefined,
): Promise<Response> {
  const topic = await topicOf(entry)
  const members = await presenceMembers(topic)
  if (!members) return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } })
  const holder = field === undefined ? undefined : holdersOf(tabsOf(members)).get(field)
  const tab: EntryTab = {
    id: crypto.randomUUID(),
    user,
    name: (await knownUsers(deps, [user])).get(user)?.name || user,
    ...(field !== undefined && (!holder || holder.user === user) ? { field } : {}),
    at: holder?.user === user ? holder.at : Date.now(),
  }
  const response = createEventStream(event, (signal) => listen(topic, tab, signal))
  response.headers.set("cache-control", "private, no-store")
  return response
}

function* changedFields({ data, body, path }: EntryEdit, { entry }: StoredEntry): Generator<string> {
  if (data)
    for (const field of new Set([...Object.keys(data), ...Object.keys(entry.data)]))
      if (!same(data[field], entry.data[field])) yield field
  if (body !== undefined && !same(body ?? null, entry.body ?? null)) yield "body"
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
  const members = await presenceMembers(await topicOf(entry))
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
