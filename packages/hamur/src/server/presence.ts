import { createError, type HamurError } from "../app/error.ts"
import { checkTopic, presetRefusal } from "./websocket.ts"

/** A member of a topic's list. */
export interface PresenceMember {
  id: string
  data?: unknown
}

/** How often an instance sends its members of a topic to the others, and how long after its last one they are dropped. */
export const PRESENCE_REFRESH = 15_000
export const PRESENCE_EXPIRY = 45_000
/** How long `members` waits for the other instances' members; one that has not answered by then is left out. */
export const PRESENCE_ANSWER = 500
/** The most members a topic holds. */
export const MAX_MEMBERS = 1000

/** The longest JSON text of a topic's members in one process or object, in characters: what `server.pubsub` carries in one message. */
export const MAX_PRESENCE_TEXT = 16 * 1024 * 1024

/** A join whose member is not JSON, or would make the JSON text of the topic's members here longer than `MAX_PRESENCE_TEXT`. */
export function presenceTooLarge(topic: string): TypeError {
  return new TypeError(
    `presence(${JSON.stringify(topic)}) members must encode as JSON of at most ${MAX_PRESENCE_TEXT} characters; the join is refused`,
  )
}

/** The refusal of a join to a full topic, a 503 on the live connection. */
export function presenceFull(topic: string): HamurError {
  return createError({
    status: 503,
    message: `presence(${JSON.stringify(topic)}) has ${MAX_MEMBERS} members, its limit; the join is refused`,
  })
}

export type PresencePush = (list: PresenceMember[]) => void
/** Runs `run` after `ms`; returns the canceller. Tests pass their own. */
export type PresenceDelay = (ms: number, run: () => void) => () => void

/**
 * What `server.pubsub` registers: `send` carries this instance's members of a topic to the others (`sync` asks them to answer
 * with theirs at once); `use` says the instance gained its first member of a topic or lost its last. Once the instance listens on a
 * topic it gained, and again after each reconnect, the relay calls `ready(topic)`, which sends the members with `sync`. `send`
 * resolves with how many other instances listen on the topic, when the relay can tell.
 */
export interface PresenceRelay {
  send(topic: string, members: PresenceMember[], sync: boolean): void | Promise<number | undefined>
  use(topic: string, used: boolean): void
}

interface Session {
  member: PresenceMember
  push: PresencePush
}

interface Remote {
  members: PresenceMember[]
  cancel: () => void
}

/** Only an active sync needs instance ids. An unknown count still makes readers wait for their timeout. */
interface Answers {
  heard?: Set<string>
  asked: number
}

interface TopicState {
  sessions: Set<Session>
  remote: Map<string, Remote>
  shown: PresenceMember[]
  answers: Answers
  /** The calls of `members` that wait for the answers. */
  readers: Set<() => void>
}

const newState = (): TopicState => ({
  sessions: new Set(),
  remote: new Map(),
  shown: [],
  answers: { asked: Infinity },
  readers: new Set(),
})

const timeoutDelay: PresenceDelay = (ms, run) => {
  const timer = setTimeout(run, ms)
  return () => clearTimeout(timer)
}

const byId = (a: PresenceMember, b: PresenceMember) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

function sameMember(a: PresenceMember, b: PresenceMember): boolean {
  if (a === b) return true
  if (a.id !== b.id) return false
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

function fits(state: TopicState | undefined, member: PresenceMember): boolean {
  try {
    const text = JSON.stringify([...(state?.sessions ?? [])].map((session) => session.member).concat(member))
    return typeof text === "string" && text.length <= MAX_PRESENCE_TEXT
  } catch {
    return false
  }
}

const sameList = (a: PresenceMember[], b: PresenceMember[]) =>
  a.length === b.length && a.every((member, index) => sameMember(member, b[index]!))

/**
 * The member lists of each topic in this process or object. A list is sorted by `id` with one entry per `id`: an `id` held
 * here shows its latest join still held, one held only by other instances the first instance's. With a relay, each topic's members
 * here go to the other instances on every change and every 15 s, and an instance's members are dropped 45 s after its last message.
 */
export class PresenceTopics {
  readonly #topics = new Map<string, TopicState>()
  readonly #delay: PresenceDelay
  #relay: PresenceRelay | undefined
  #stopRefresh: (() => void) | undefined

  constructor(delay: PresenceDelay = timeoutDelay) {
    this.#delay = delay
  }

  /** The topics that have a member or a reader here. */
  get size(): number {
    return this.#topics.size
  }

  /**
   * Joins `member` to `topic` and pushes the list to `push` at once and on every change; returns the leave. Throws `presenceFull` when
   * the topic holds 1000 other ids, and `presenceTooLarge` when the members of every join held here, this one with them, are not JSON
   * of at most `MAX_PRESENCE_TEXT` characters (counted per join, so any leave keeps the rest within it).
   */
  join(topic: string, member: PresenceMember, push: PresencePush): () => void {
    let state = this.#topics.get(topic)
    if (!fits(state, member)) throw presenceTooLarge(topic)
    if (state) {
      const list = this.#list(state)
      if (list.length >= MAX_MEMBERS && !list.some((held) => held.id === member.id)) throw presenceFull(topic)
    }
    const fresh = !state
    state ??= newState()
    if (fresh) this.#topics.set(topic, state)
    const session: Session = { member, push }
    state.sessions.add(session)
    if (fresh) this.#relay?.use(topic, true)
    else this.#announce(topic, state, false)
    this.#refresh()
    this.#changed(state, session)
    let left = false
    return () => {
      if (left) return
      left = true
      this.#leave(topic, state, session)
    }
  }

  /** The members another instance holds of `topic`, which replace its earlier ones; none drops them. */
  receive(instance: string, topic: string, members: PresenceMember[], sync: boolean): void {
    const state = this.#topics.get(topic)
    if (!state) return
    state.remote.get(instance)?.cancel()
    // A kept key keeps its place, which decides whose data an id held by several instances shows.
    if (members.length) {
      const entry: Remote = {
        members,
        cancel: this.#delay(PRESENCE_EXPIRY, () => {
          if (state.remote.get(instance) !== entry) return
          state.remote.delete(instance)
          this.#changed(state)
        }),
      }
      state.remote.set(instance, entry)
    } else state.remote.delete(instance)
    if (sync) this.#announce(topic, state, false)
    this.#changed(state)
    if (state.answers.heard) {
      state.answers.heard.add(instance)
      this.#settle(state)
    }
  }

  /**
   * The list of `topic` for a reader that does not join it. With a relay and no list kept here yet, it asks the other instances and
   * waits for their answers, `PRESENCE_ANSWER` at most.
   */
  async members(topic: string): Promise<PresenceMember[]> {
    const held = this.#topics.get(topic)
    if (!this.#relay || held?.answers.asked === 0) return held ? this.#list(held) : []
    const state = held ?? newState()
    const whole = new Promise<void>((resolve) => {
      const done = () => {
        cancel()
        state.readers.delete(done)
        resolve()
      }
      const cancel = this.#delay(PRESENCE_ANSWER, () => {
        state.answers.asked = 0
        this.#settle(state)
      })
      state.readers.add(done)
    })
    if (!held) {
      this.#topics.set(topic, state)
      this.#relay.use(topic, true)
    }
    await whole
    const list = this.#list(state)
    if (!state.sessions.size && !state.readers.size && this.#topics.get(topic) === state) this.#drop(topic, state)
    return list
  }

  /** Called by `server.pubsub` at start, and with nothing at its close, which drops the other instances' members. */
  setRelay(next: PresenceRelay | undefined): void {
    this.#stopRefresh?.()
    this.#stopRefresh = undefined
    this.#relay = next
    for (const [topic, state] of this.#topics) {
      for (const { cancel } of state.remote.values()) cancel()
      state.remote.clear()
      state.answers = { asked: next ? Infinity : 0 }
      this.#settle(state)
      next?.use(topic, true)
      this.#changed(state)
    }
    this.#refresh()
  }

  /** Called by the relay once the instance listens on `topic`: sends this instance's members and asks the others for theirs. */
  ready(topic: string): void {
    const state = this.#topics.get(topic)
    if (!state) return
    const answers: Answers = { heard: new Set(), asked: Infinity }
    state.answers = answers
    void Promise.resolve(this.#announce(topic, state, true)).then((others) => {
      if (state.answers !== answers || !answers.heard) return
      if (others === undefined) {
        answers.heard = undefined
        return
      }
      answers.asked = others
      this.#settle(state)
    })
  }

  #leave(topic: string, state: TopicState, session: Session): void {
    state.sessions.delete(session)
    if (state.sessions.size || state.readers.size) {
      this.#announce(topic, state, false)
      this.#changed(state)
      return
    }
    this.#relay?.send(topic, [], false)
    this.#drop(topic, state)
  }

  #settle(state: TopicState): void {
    const { answers } = state
    if ((answers.heard?.size ?? 0) < answers.asked) return
    answers.heard = undefined
    answers.asked = 0
    for (const done of [...state.readers]) done()
  }

  #drop(topic: string, state: TopicState): void {
    this.#topics.delete(topic)
    for (const { cancel } of state.remote.values()) cancel()
    state.remote.clear()
    this.#relay?.use(topic, false)
    if (!this.#topics.size) {
      this.#stopRefresh?.()
      this.#stopRefresh = undefined
    }
  }

  /** The topic's list: this instance's members, and with `remote` the other instances' too. */
  #list(state: TopicState, remote = true): PresenceMember[] {
    const members = new Map<string, PresenceMember>()
    for (const { member } of state.sessions) members.set(member.id, member)
    if (remote)
      for (const entry of state.remote.values())
        for (const member of entry.members) if (!members.has(member.id)) members.set(member.id, member)
    return [...members.values()].sort(byId)
  }

  #announce(topic: string, state: TopicState, sync: boolean): void | Promise<number | undefined> {
    return this.#relay?.send(topic, this.#list(state, false), sync)
  }

  /** Pushes the list to every session when it changed, and to `joined` whatever it is; one array for all, which a reader copies. */
  #changed(state: TopicState, joined?: Session): void {
    const list = this.#list(state)
    const changed = !sameList(list, state.shown)
    state.shown = list
    for (const session of [...state.sessions]) if (changed || session === joined) session.push(list)
  }

  #refresh(): void {
    if (this.#stopRefresh || !this.#relay || !this.#topics.size) return
    this.#stopRefresh = this.#delay(PRESENCE_REFRESH, () => {
      this.#stopRefresh = undefined
      for (const [topic, state] of this.#topics) this.#announce(topic, state, false)
      this.#refresh()
    })
  }
}

/** The member lists of this process, which `server.pubsub` links to the other instances. */
const processTopics = new PresenceTopics()

/** Called by `server.pubsub` at start, and with nothing at its close. */
export function setPresenceRelay(next: PresenceRelay | undefined): void {
  processTopics.setRelay(next)
}

/** Called by `server.pubsub` once it listens on a presence topic's channel, at the first join and after each reconnect. */
export function presenceReady(topic: string): void {
  processTopics.ready(topic)
}

/** Called by `server.pubsub` with the members another instance sent on `<prefix>presence:<topic>`. */
export function receivePresence(instance: string, topic: string, members: PresenceMember[], sync: boolean): void {
  processTopics.receive(instance, topic, members, sync)
}

/** How `presence` joins a topic: calls `push` with each list and `end` once the source ends, with the error that ended it; returns the leave. */
export type PresenceSource = (
  topic: string,
  member: PresenceMember,
  push: PresencePush,
  end: (error?: unknown) => void,
) => () => void

const localSource: PresenceSource = (topic, member, push) => processTopics.join(topic, member, push)

/** The refusal of a read of a list that is kept but did not answer, a 503: another try may pass. */
export const presenceUnread = (): HamurError =>
  createError({ status: 503, message: "The presence list cannot be read now; try again" })

/** How `presenceMembers` reads the list of a topic; `undefined` where no list is kept, and `presenceUnread` thrown while it cannot be reached. */
export type PresenceReader = (topic: string) => Promise<PresenceMember[] | undefined>

let presenceSource: PresenceSource | undefined
let presenceReader: PresenceReader = (topic) => processTopics.members(topic)

/** Called by a preset whose `presence` joins elsewhere than this process: cloudflare, the `"hamur"` object or the refusal. */
export function setPresenceSource(source: PresenceSource, reader: PresenceReader): void {
  presenceSource = source
  presenceReader = reader
}

const READ_DONE: IteratorReturnResult<undefined> = { done: true, value: undefined }

/**
 * The lists `join` pushes; a list not yet read is replaced by the next, so a slow reader gets the latest and never falls behind.
 * It ends when `signal` aborts or `return()` is called, and leaves once, whatever ended it. A throw of `join` is thrown here.
 */
export function readPresence<M extends PresenceMember>(
  signal: AbortSignal,
  join: (push: PresencePush, end: (error?: unknown) => void) => () => void,
): AsyncIterableIterator<M[]> {
  let latest: M[] | undefined
  const waiting: Array<{ resolve: (result: IteratorResult<M[]>) => void; reject: (error: unknown) => void }> = []
  let ended = signal.aborted
  let failed: { error: unknown } | undefined
  let leave: (() => void) | undefined

  const finish = (error?: unknown, failing = false): void => {
    if (ended) return
    ended = true
    signal.removeEventListener("abort", aborted)
    latest = undefined
    const [first, ...rest] = waiting.splice(0)
    if (failing) {
      if (first) first.reject(error)
      else failed = { error }
    } else first?.resolve(READ_DONE)
    for (const waiter of rest) waiter.resolve(READ_DONE)
    const stop = leave
    leave = undefined
    stop?.()
  }
  const aborted = () => finish()
  const push = (list: PresenceMember[]): void => {
    if (ended) return
    const waiter = waiting.shift()
    if (waiter) waiter.resolve({ done: false, value: list.slice() as M[] })
    else latest = list as M[]
  }

  if (!ended) {
    const stop = join(push, (error) => finish(error, error !== undefined))
    if (ended) stop()
    else {
      leave = stop
      signal.addEventListener("abort", aborted, { once: true })
    }
  }

  return {
    next(): Promise<IteratorResult<M[]>> {
      if (latest) {
        const value = latest.slice()
        latest = undefined
        return Promise.resolve({ done: false, value })
      }
      if (failed) {
        const { error } = failed
        failed = undefined
        return Promise.reject(error)
      }
      if (ended) return Promise.resolve(READ_DONE)
      return new Promise((resolve, reject) => waiting.push({ resolve, reject }))
    },
    return(): Promise<IteratorResult<M[]>> {
      finish()
      return Promise.resolve(READ_DONE)
    },
    [Symbol.asyncIterator]() {
      return this
    },
  }
}

/**
 * Joins `member` to the member list of `topic` and yields the list, sorted by `id` with one entry per `id` however many
 * connections hold it, at once and on every change; the member leaves when `signal` aborts. It reaches what `publish` reaches. A
 * topic holds at most 1000 members: `presence("room:1") has 1000 members, its limit; the join is refused`, a 503.
 */
export function presence<M extends { id: string; data?: unknown }>(
  topic: string,
  member: M,
  options: { signal: AbortSignal },
): AsyncIterable<M[]> {
  checkTopic(topic)
  const refused = presetRefusal()
  if (refused) throw refused
  const source = presenceSource ?? localSource
  return readPresence<M>(options.signal, (push, end) => source(topic, member, push, end))
}

/** The members of `topic` now, for a reader that does not join; `undefined` on a preset that keeps no lists. Throws `presenceUnread` while the list cannot be reached. */
export async function presenceMembers(topic: string): Promise<PresenceMember[] | undefined> {
  checkTopic(topic)
  return presetRefusal() ? undefined : presenceReader(topic)
}
