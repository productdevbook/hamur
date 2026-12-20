import { createError, createEventStream, presence, publish, subscribe, type HamurEvent } from "hamur/server"
import { presenceMembers, sha256Hex } from "hamur/server/internal"
import { tenantTopic } from "../keys.ts"
import { sameField } from "../../same-field.ts"
import { withoutSlash } from "../paths.ts"
import { iso, type EntryEdit } from "../publish.ts"
import { senderOf } from "../typing.ts"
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
  /** In the first event, the version of the entry. */
  version?: number
  /** In the first event, whether the tab sends and gets what is typed in the body: not for one who may only read, nor past `TYPING_TABS`. */
  shares?: boolean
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
  /** Who the messages of the tab are from, when it shares the body. */
  sender?: string
  claims: Array<[field: string, at: number]>
}

/** A message of one open tab to the others, as it is published. */
interface Typed {
  from: string
  user: string
  message: unknown
  /** The server's word that the changes of the message are of `from`, for who passes them on. */
  seal?: string
}

/** The name of a tab: what its messages to the others are told apart by. */
export const TAB = /^[\w-]{8,64}$/

/** How many tabs type in one body together. */
export const TYPING_TABS = 12

/** The refusal of a message where nothing carries it to the other tabs. */
export const NO_CHANNEL = "This server carries no messages between editors"

/** The longest topic `presence` takes. */
const MAX_TOPIC = 256

async function topicOf({ tenant, collection, id }: EntryKey, ...more: string[]): Promise<string> {
  const topic = tenantTopic(tenant, collection, id, ...more)
  return topic.length <= MAX_TOPIC ? topic : tenantTopic(tenant, await sha256Hex(topic))
}

const bodyTopicOf = (entry: EntryKey) => topicOf(entry, "body")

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

const ENDED: IteratorReturnResult<undefined> = { done: true, value: undefined }

/**
 * Yields who has the entry open, at once and on every change, while `tab` is one of them; with the topic `typing` also each message another
 * tab sends, as an event `typing`.
 */
async function* listen(
  topic: string,
  { id, ...data }: EntryTab,
  signal: AbortSignal,
  version: number,
  typing?: string,
) {
  const stop = new AbortController()
  const end = () => stop.abort()
  const timer = setTimeout(end, PRESENCE_LIFE)
  signal.addEventListener("abort", end, { once: true })
  if (signal.aborted) end()
  try {
    const messages =
      typing === undefined ? undefined : subscribe(typing, { signal: stop.signal })[Symbol.asyncIterator]()
    const lists = presence(topic, { id, data }, { signal: stop.signal })[Symbol.asyncIterator]()
    const nextList = async () => ({ list: await lists.next() })
    // A tab that fell too far behind ends its stream; on the next one it asks the others for what it missed.
    const nextTyped = async () => ({ typed: await messages!.next().catch(() => ENDED) })
    let tabs: EntryTab[] | undefined
    let list = nextList()
    let typed = messages && nextTyped()
    for (;;) {
      const next = await Promise.race(typed && tabs ? [list, typed] : [list])
      if ("list" in next) {
        if (next.list.done) return
        // The first list of a topic this instance did not have yet is without the members of the others.
        const isFirst = tabs === undefined
        const all = isFirst ? await presenceMembers(topic).catch(() => undefined) : undefined
        tabs = tabsOf(all ?? next.list.value)
        const first = isFirst ? { version, shares: typing !== undefined } : {}
        yield { data: { ...presenceFor(data.user, id, tabs), ...first } }
        list = nextList()
      } else {
        if (next.typed.done) return
        const { from, user, message, seal } = next.typed.value as Typed
        const name = tabs?.find((tab) => tab.user === user)?.name ?? user
        if (from !== data.sender)
          yield { event: "typing", data: { from, name, message, ...(seal === undefined ? {} : { seal }) } }
        typed = nextTyped()
      }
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

/** When the entry got its last version, 0 for one that has none kept. */
async function lastVersion(deps: AdminDeps, { tenant, collection, id }: EntryKey): Promise<number> {
  const [row] = await deps.db().sql<{
    at: string | Date | null
  }>`SELECT MAX(created_at) AS at FROM cms_revisions WHERE tenant_id = ${tenant} AND collection = ${collection} AND entry_id = ${id}`
  return row?.at ? Date.parse(iso(row.at)!) : 0
}

/**
 * The event stream of who has the entry at `version` open, with `user` one of them who holds `fields`, but those another member holds already;
 * with `tab` it has what the other tabs send too, while there is room for it. 204 where no list is kept, on a preset without sockets; 503
 * while it cannot be read.
 */
export async function joinEntry(
  event: HamurEvent,
  deps: AdminDeps,
  entry: EntryKey,
  user: string,
  version: number,
  fields: readonly string[],
  tab?: string,
): Promise<Response> {
  const topic = await topicOf(entry)
  const members = await presenceMembers(topic)
  if (!members) return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } })
  const tabs = tabsOf(members)
  const holders = holdersOf(tabs)
  const now = Date.now()
  const own = new Map<string, number>()
  for (const one of tabs)
    if (one.user === user) for (const [field, at] of one.claims) own.set(field, Math.max(at, own.get(field) ?? 0))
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
  const sender = tab === undefined ? undefined : await senderOf(user, tab)
  const senders = new Set(tabs.flatMap((one) => one.sender ?? []))
  const shares = sender !== undefined && (senders.has(sender) || senders.size < TYPING_TABS)
  const opened: EntryTab = { id: crypto.randomUUID(), user, name, claims, ...(shares ? { sender } : {}) }
  const typing = shares ? await bodyTopicOf(entry) : undefined
  const response = createEventStream(event, (signal) => listen(topic, opened, signal, version, typing))
  response.headers.set("cache-control", "private, no-store")
  return response
}

/** How long after its last version an entry is taken to be open nowhere, on a preset that keeps no lists. */
const UNSEEN = 24 * 60 * 60_000

/** Whether no other tab than `tab` has the entry open; not while the list cannot be read. */
export async function isAlone(deps: AdminDeps, entry: EntryKey, user: string, tab: string): Promise<boolean> {
  const members = await presenceMembers(await topicOf(entry)).catch(() => null)
  if (members === null) return false
  if (members === undefined) return (await lastVersion(deps, entry)) < Date.now() - UNSEEN
  const own = await senderOf(user, tab)
  return tabsOf(members).every(({ sender }) => sender === own)
}

/** Sends `message` of the tab `sender` to the other tabs that type in the entry, with the `seal` of its changes. */
export async function tellEntry(
  entry: EntryKey,
  user: string,
  sender: string,
  { message, seal }: { message: unknown; seal?: string },
): Promise<void> {
  const topic = await bodyTopicOf(entry)
  const typed: Typed = { from: sender, user, message, ...(seal === undefined ? {} : { seal }) }
  try {
    await publish(topic, typed)
  } catch (error) {
    // A preset that carries no messages keeps no lists either; any other failure is told as it is.
    const members = await presenceMembers(await topicOf(entry)).catch(() => null)
    throw members === undefined ? createError({ status: 501, message: NO_CHANNEL }) : error
  }
}

function* changedFields({ data, body, typing, path }: EntryEdit, { entry }: StoredEntry): Generator<string> {
  if (data)
    for (const field of new Set([...Object.keys(data), ...Object.keys(entry.data)]))
      if (!sameField(data[field], entry.data[field])) yield field
  if (typing?.changes.length || (body !== undefined && !sameField(body, entry.body))) yield "body"
  if (path !== undefined && (path === null ? null : withoutSlash(path)) !== entry.path) yield "path"
}

/**
 * Throws the 409 of a save by `user` that changes a field another member holds. Nothing is refused where the list
 * cannot be read: the version of the entry is what keeps a save from writing over another.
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
