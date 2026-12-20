import type { MdNode, MdRoot } from "hamur/markdown"
import {
  crdtCovers,
  CrdtDocument,
  crdtEnd,
  isCrdtOp,
  type CrdtDraft,
  type CrdtOp,
  type CrdtStep,
  type CrdtVersion,
} from "hamur/markdown/internal"
import type { TypingDocument, TypingRow } from "../src/server/typing.ts"
import { bodyOf, documentFrom, mergeBody } from "../src/shared-body.ts"
import {
  bothLoads,
  DOCUMENT_MAX,
  hasRoom,
  isOver,
  memberSite,
  MESSAGE_MAX,
  NO_ROOM,
  TYPING_FORM,
  type SealedChanges,
} from "../src/typing-format.ts"
import type { Answer } from "./api.ts"

/** How long what is typed waits for more of it before it is sent. */
export const SEND_WAIT = 250
/** How long a change that is missing may still come by itself before the others are asked for it. */
export const ASK_WAIT = 1000
/** How long what others typed waits for more of it before one of those who have it says so. */
const CONFIRM_WAIT = 2000
/** How long it counts that a tab said what it has: each says it every 30 s, and a hidden or closed one no more. */
const CONFIRMED = 35_000
/** A tab that said nothing for this long is gone. */
const GONE = 75_000
/** The longest wait before a message that was not sent is tried again. */
const RETRY_MAX = 30_000
/** How often one thing is asked for in vain. */
const ASKS_MAX = 5
/** How often a save is sent again after others stored the entry. */
const SAVES_MAX = 3
/** The characters of changes one message has. */
const PART = 200_000
/** The copy of what is stored, which nobody edits. */
const STORED = "stored0"

/** The place of a caret: the unit before it, or the block whose form it is in. */
type Place = string | { form: string }
export type Caret = { id: string; offset: number } | { form: string }

/** What one tab tells the others. */
export interface TypingMessage {
  /** A tab of a deployment with another form is not heard. */
  form: number
  doc: string
  /** How far the sender knows the changes. */
  known: CrdtVersion
  /** The version of the entry the sender has. */
  version: number
  /** Changes of the sender. */
  changes?: readonly CrdtOp[]
  /** Changes of others who are not there, for one who asked; the server passes on those whose seal is its own. */
  relayed?: readonly SealedChanges[]
  digest?: string
  caret?: Place
  /** What `known` does not have is wanted. */
  ask?: true
  /** It answers one who asked. */
  answer?: true
  bye?: true
}

/** Another member who types in the body. */
export interface Peer {
  from: string
  name: string
  caret: Caret | undefined
}

/** What a save sends in place of the body. */
export interface TypingChanges {
  form: number
  doc: string
  changes: CrdtOp[]
}

export interface TogetherContext {
  /** Asks for the document of the entry: all of it, or the rows after the version `after` of the document `doc`. */
  load(known?: { doc: string; after: number }): Promise<TypingDocument | undefined>
  /** Sends a message to the others; `isLast` as the page closes. Gives whether it was sent. */
  send(message: TypingMessage, isLast: boolean): Promise<boolean>
  /** The document changed by others; when `isNew`, no step made before can be undone in it. */
  changed(isNew: boolean): void
  /** Others came, left or moved their caret. */
  moved(): void
  /** The body of the entry is another document now: what is typed here and not stored is in none. */
  ended(): void
}

interface Known {
  name: string
  caret: Place | undefined
  at: number
  /** How far it knows the changes of this document. */
  knows: CrdtVersion
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const isVersion = (value: unknown): value is CrdtVersion => isRecord(value) && Object.values(value).every(isCount)
const isPlace = (value: unknown): value is Place =>
  typeof value === "string" || (isRecord(value) && typeof value.form === "string")

interface Heard {
  from: string
  name: string
  message: TypingMessage
  seal: string | undefined
}

/** A message another tab sent, `undefined` for what is none; the changes in it are checked as they are applied. */
function read(event: unknown): Heard | undefined {
  if (!isRecord(event) || !isRecord(event.message)) return undefined
  const { from, name, message, seal } = event
  const { form, doc, known, version, changes = [], relayed = [], digest, caret } = message
  if (typeof from !== "string" || typeof name !== "string" || typeof doc !== "string") return undefined
  if (form !== TYPING_FORM || (seal !== undefined && typeof seal !== "string")) return undefined
  if (!isVersion(known) || !isCount(version) || !Array.isArray(changes) || !Array.isArray(relayed)) return undefined
  if (digest !== undefined && typeof digest !== "string") return undefined
  if (caret !== undefined && !isPlace(caret)) return undefined
  return { from, name, message: message as unknown as TypingMessage, seal: seal as string | undefined }
}
const isSealed = (value: unknown): value is SealedChanges =>
  isRecord(value) && typeof value.from === "string" && typeof value.seal === "string" && Array.isArray(value.changes)

const siteOf = (change: unknown) => (isRecord(change) && typeof change.s === "string" ? change.s : "")
/** The tab whose site it is, `undefined` for a site of the server. */
const tabOf = (site: string): string | undefined => memberSite(site)?.tab
/** Those of `changes` that are of the tab `from`. */
const madeBy = (from: string, changes: readonly CrdtOp[]) => changes.filter((one) => tabOf(siteOf(one)) === from)

/** Whether `version` has each of `changes`. */
const isCovered = (changes: readonly CrdtOp[], version: CrdtVersion) =>
  changes.every((one) => (version[siteOf(one)] ?? 0) >= crdtEnd(one))

/** How far one or the other goes. */
const higher = (a: CrdtVersion, b: CrdtVersion): CrdtVersion => {
  const both = { ...a }
  for (const [site, end] of Object.entries(b)) both[site] = Math.max(both[site] ?? 0, end)
  return both
}

/** `items` in parts a message can have, each item whole; `opsIn` gives the changes of one. */
function partsOf<T>(items: readonly T[], opsIn: (item: T) => readonly CrdtOp[]): T[][] {
  const parts: T[][] = [[]]
  const none = new CrdtDocument(STORED)
  let size = 0
  let load = none.load
  for (const item of items) {
    const own = JSON.stringify(item).length
    const more = none.loadOf(opsIn(item))
    const both = bothLoads(load, more)
    if (parts.at(-1)!.length && (size + own > PART || isOver(bothLoads(both, both), MESSAGE_MAX))) {
      parts.push([])
      size = 0
      load = none.load
    }
    parts.at(-1)!.push(item)
    size += own
    load = bothLoads(load, more)
  }
  return parts
}
const changesIn = (ops: readonly CrdtOp[]) => partsOf(ops, (op) => [op])

const sorted = (value: unknown) =>
  JSON.stringify(value, (_, one: unknown) =>
    isRecord(one) ? Object.fromEntries(Object.entries(one).sort(([a], [b]) => (a < b ? -1 : 1))) : one,
  )

/**
 * What each stamp of a change says; a site that types on may have the same stamps in longer or shorter changes. What its site had read is
 * said with the first one, as a change that names what it did not read does nothing.
 */
function* stampsOf(op: CrdtOp): Generator<[unit: string, says: string]> {
  const { s, l, p: _p, d = {}, ...rest } = op
  if (op.k !== "add") return void (yield [`${l}@${s}`, sorted([rest, d])])
  let stamp = l
  let at: unknown = op.at
  for (const piece of op.u)
    for (const one of typeof piece === "string" ? [...piece] : [piece]) {
      const unit = `${stamp++}@${s}`
      yield [unit, sorted([at, one, op.m ?? null, stamp === l + 1 ? d : {}])]
      at = [unit, 1]
    }
}

/** The sites under whose name `stored` has something else than `own` at the same place. */
function forgedSites(stored: readonly CrdtOp[], own: readonly CrdtOp[]): Set<string> {
  const known = new Map(own.flatMap((op) => [...stampsOf(op)]))
  const isForged = (op: CrdtOp) => [...stampsOf(op)].some(([unit, says]) => (known.get(unit) ?? says) !== says)
  return new Set(stored.filter(isForged).map(({ s }) => s))
}

function rowsIn(document: CrdtDocument, rows: readonly TypingRow[]): CrdtDocument {
  for (const { changes } of rows)
    document.apply(
      Array.isArray(changes) && changes[0] === "root"
        ? documentFrom(changes as unknown as MdRoot)
        : (changes as CrdtOp[]),
    )
  return document
}

/**
 * The body of an entry as several type in it at once. Every tab has the document the server keeps and sends its changes to the others; one
 * that missed some, or comes later, asks for them. Whoever presses "Save" stores what everybody typed by then.
 */
export class Together {
  readonly #context: TogetherContext
  readonly #doc: string
  /** The tab, as the server names it. */
  readonly #tab: string
  #sites: number
  #document: CrdtDocument
  /** What the database has of the document, and the version of the entry that is of. */
  #stored: CrdtDocument
  #version: number
  /** What was typed in this tab, each with how far its site was then; without a step for what cannot be taken back alone. */
  #steps: Array<{ step?: CrdtStep; end: number }> = []
  readonly #peers = new Map<string, Known>()
  /** What the others sent that is not stored, by the seal the server gave it, for who comes after they left. */
  readonly #heard = new Map<string, SealedChanges>()
  #isOn = false
  #isOver = false
  /** How far this site's own changes are with the others: to the end of the last message that was answered. */
  #sent = 0
  #caret: Place | undefined
  #isCaretNew = false
  /** The messages that wait for the one under way, beside what is typed. */
  #queue: Array<Partial<TypingMessage>> = []
  #isSending = false
  #retry = ASK_WAIT
  /** What the others know that is missing here, and how often it was asked for. */
  #missing: CrdtVersion | undefined
  #asks = 0
  #looking: Promise<void> | undefined
  /** A version the others told of that the server did not have. */
  #doubted = -1
  #reloaded = -Infinity
  readonly #timers = new Map<string, ReturnType<typeof setTimeout>>()

  constructor(context: TogetherContext, { doc, site, version, changes }: TypingDocument) {
    const { tab, number } = memberSite(site)!
    this.#context = context
    this.#doc = doc
    this.#tab = tab
    this.#sites = number
    this.#stored = rowsIn(new CrdtDocument(STORED), changes)
    this.#document = this.#stored.fork(site)
    this.#version = version
  }

  /** The body as it is here; it is read alone and changed with `edit`. */
  get document(): CrdtDocument {
    return this.#document
  }

  /** The tab, as the others are told of it. */
  get tab(): string {
    return this.#tab
  }

  /** What was typed and is not in the database, as the nodes of the body that it changed. */
  get typed(): MdNode[] {
    const nodesIn = (document: CrdtDocument) => bodyOf(document).slice(2) as MdNode[]
    const stored = new Set(nodesIn(this.#stored).map(sorted))
    return nodesIn(this.#document).filter((node) => !stored.has(sorted(node)))
  }

  /** Whether the body would be another without what was typed in this tab and is not in the database; what was undone is nothing. */
  get isTyped(): boolean {
    const steps = this.#unsavedSteps()
    if (!steps.length) return false
    const without = this.#document.fork(this.#document.site)
    for (const { step } of steps.toReversed()) {
      if (!step) return true
      without.undo(step)
    }
    return sorted(bodyOf(without)) !== sorted(bodyOf(this.#document))
  }

  /** The others, in the order they came. */
  get peers(): Peer[] {
    return this.#here().map(([from, { name, caret }]) => ({
      from,
      name,
      caret: typeof caret === "string" ? this.#document.place(caret) : caret,
    }))
  }

  /** Whether leaving now may lose something: changes the database lacks that no other tab said lately it has. */
  get isUnsaved(): boolean {
    const typed = this.#document.since(this.#stored.version)
    if (!typed.length) return false
    return !this.#here().some(([, { at, knows }]) => Date.now() - at <= CONFIRMED && isCovered(typed, knows))
  }

  /** Why no save would be taken, for the member to read: the document has no room for what it holds. */
  get refusal(): string | undefined {
    return isOver(this.#document.load, DOCUMENT_MAX) ? NO_ROOM : undefined
  }

  /** Changes the body, or the body as it was at `version`. The step given back is for `undo`. */
  edit(run: (draft: CrdtDraft) => void, version?: CrdtVersion): CrdtStep {
    return this.#made(this.#document.edit(run, version).step)
  }

  /** Takes back what is left of one's own `step`. */
  undo(step: CrdtStep): CrdtStep {
    return this.#made(this.#document.undo(step).step)
  }

  #made(step: CrdtStep): CrdtStep {
    this.#steps.push({ step, end: this.#document.version[this.#document.site] ?? 0 })
    this.#soon()
    return step
  }

  #unsavedSteps() {
    const saved = this.#stored.version[this.#document.site] ?? 0
    return this.#steps.filter(({ end }) => end > saved)
  }

  /** The caret is at a place in the text of a block, in the form of one, or in none. */
  caret(place: Caret | undefined): void {
    const next = place && ("form" in place ? place : this.#document.anchor(place.id, place.offset))
    if (sorted(next) === sorted(this.#caret)) return
    this.#caret = next
    this.#isCaretNew = true
    this.#soon()
  }

  /**
   * A stream is open, and its first event says this; `isGap` when it is the first stream, or something may have been missed since the last
   * one. A tab that does not share, as one past the limit, types as one without a channel.
   */
  open({ version, shares }: { version: number; shares: boolean }, isGap: boolean): void {
    this.#isOn = shares
    // Who left meanwhile said so to others alone; who is there still answers.
    if (!shares || isGap) this.#peers.clear()
    if (version > this.#version) void this.#look()
    if (shares && (isGap || this.#here().length)) this.#say(isGap ? { ask: true } : {})
  }

  /** Takes what another tab sent: the data of one event. What cannot be read changes nothing. */
  receive(event: unknown): void {
    const heard = read(event)
    if (!heard || this.#isOver || !this.#isOn) return
    const { from, name, message, seal } = heard
    const isNew = !this.#peers.has(from)
    if (message.bye) this.#peers.delete(from)
    else {
      const knows = message.doc === this.#doc ? message.known : {}
      this.#peers.set(from, { name, caret: message.caret, at: Date.now(), knows })
    }
    if (message.doc === this.#doc) this.#take(from, message, seal)
    else if (message.version !== this.#doubted) {
      this.#doubted = message.version
      void this.#look()
    }
    if (isNew && !message.bye && !message.answer) this.#sayHere()
    this.#context.moved()
  }

  /** What was typed and is not in the database, of everybody: what a save sends. */
  unsaved(): TypingChanges {
    return { form: TYPING_FORM, doc: this.#doc, changes: this.#document.since(this.#stored.version) }
  }

  /**
   * Saves the body with `send`, as the version the form was read at. After others stored the entry `reread` takes what they changed into
   * the form and gives the version that is now, or `undefined` when somebody has to look at it first; then the save is sent again.
   */
  async save(
    version: number,
    send: (version: number, typing: TypingChanges) => Promise<Answer<{ version: number }>>,
    reread: () => Promise<number | undefined>,
  ): Promise<Answer<{ version: number }>> {
    for (let at = version, tries = 0; ; tries++) {
      const typing = this.unsaved()
      const answer = await send(at, typing)
      if (answer.ok) {
        const { version: next } = answer.data
        if (this.#version === at) this.#adopt([{ version: next, changes: typing.changes }], next)
        else await this.#look()
        this.#sayHere()
        return answer
      }
      if (answer.status !== 409 || tries === SAVES_MAX) return answer
      const now = await reread()
      await this.#look()
      if (now === undefined || this.#isOver) return answer
      at = now
    }
  }

  /** Nothing the others send has come for a while: they are not shown until `open`. */
  lost(): void {
    this.#isOn = false
    this.#peers.clear()
  }

  /**
   * The page closes: what no message that was answered had goes to the others, beside the one under way. With `isKept` the browser may show
   * the page again as it is, and then it goes on.
   */
  leave(isKept = false): void {
    if (this.#isOver) return
    const isHeard = this.#here().length > 0
    const parts = changesIn(this.#unsent())
    if (!isKept) this.#stop()
    if (!isHeard) return
    for (const changes of parts)
      void this.#context.send({ ...this.#message(), ...(changes.length ? { changes } : {}), bye: true }, true)
  }

  #stop(): void {
    this.#isOver = true
    for (const timer of this.#timers.values()) clearTimeout(timer)
    this.#timers.clear()
  }

  /** The others that are there still. */
  #here(): Array<[string, Known]> {
    for (const [from, { at }] of this.#peers) if (Date.now() - at > GONE) this.#peers.delete(from)
    return [...this.#peers]
  }

  /** Whether this tab is the one of those beside `from` that speaks for them. */
  #isFirst(from: string): boolean {
    return !this.#here().some(([other]) => other !== from && other < this.#tab)
  }

  #isOwn(site: string): boolean {
    return tabOf(site) === this.#tab
  }

  /** What others who left typed and `known` does not have. */
  #leftBehind(known: CrdtVersion): SealedChanges[] {
    const here = new Set(this.#here().map(([from]) => from))
    return [...this.#heard.values()].filter(({ from, changes }) => !here.has(from) && !isCovered(changes, known))
  }

  #later(name: string, wait: number, run: () => void): void {
    if (this.#timers.has(name) || this.#isOver) return
    this.#timers.set(
      name,
      setTimeout(() => {
        this.#timers.delete(name)
        run()
      }, wait),
    )
  }

  #message(): TypingMessage {
    return {
      form: TYPING_FORM,
      doc: this.#doc,
      known: this.#document.version,
      version: this.#version,
      ...(this.#caret === undefined ? {} : { caret: this.#caret }),
    }
  }

  #say(more: Partial<TypingMessage>): void {
    this.#queue.push(more)
    void this.#run()
  }

  /** Says soon that this tab is there and how far it is. */
  #sayHere(): void {
    if (this.#here().length) this.#later("here", SEND_WAIT, () => this.#say({}))
  }

  #unsent(): CrdtOp[] {
    const { site, version } = this.#document
    const from = Math.max(this.#sent, this.#stored.version[site] ?? 0)
    return this.#document.since({ ...version, [site]: from })
  }

  #soon(wait = SEND_WAIT): void {
    if (this.#here().length) this.#later("send", wait, () => void this.#run())
  }

  /** Sends what waits, one message after the other. */
  async #run(): Promise<void> {
    if (this.#isSending) return
    this.#isSending = true
    for (let next = this.#next(); next; next = this.#next()) {
      const isSent = await this.#context.send(next.message, false).catch(() => false)
      if (isSent) {
        this.#retry = ASK_WAIT
        next.sent()
        continue
      }
      clearTimeout(this.#timers.get("send"))
      this.#timers.delete("send")
      this.#later("send", this.#retry, () => void this.#run())
      this.#retry = Math.min(this.#retry * 2, RETRY_MAX)
      break
    }
    this.#isSending = false
  }

  #next(): { message: TypingMessage; sent(): void } | undefined {
    if (this.#isOver || !this.#isOn) return undefined
    const [more] = this.#queue
    if (more) {
      const message = { ...this.#message(), digest: this.#document.digest(), ...more }
      return { message, sent: () => void this.#queue.shift() }
    }
    if (!this.#here().length) return undefined
    const { site, version } = this.#document
    const [changes, behind] = changesIn(this.#unsent()) as [CrdtOp[], CrdtOp[]?]
    const caret = this.#caret
    if (!changes.length && !this.#isCaretNew) return undefined
    return {
      message: { ...this.#message(), ...(changes.length ? { changes } : {}) },
      sent: () => {
        if (caret === this.#caret) this.#isCaretNew = false
        if (site === this.#document.site) this.#sent = Math.max(this.#sent, behind?.[0]!.p ?? version[site] ?? 0)
      },
    }
  }

  /** A message of this document. */
  #take(
    from: string,
    { changes = [], relayed = [], known, version, digest, ask }: TypingMessage,
    seal: string | undefined,
  ): void {
    const sealed = [...(seal === undefined ? [] : [{ from, changes, seal }]), ...relayed.filter(isSealed)].filter(
      (one) => one.from !== this.#tab && one.changes.length > 0 && one.changes.every(isCrdtOp),
    )
    const typed = [
      ...madeBy(from, changes),
      ...relayed.filter(isSealed).flatMap((one) => madeBy(one.from, one.changes)),
    ]
    const isTaken = hasRoom(this.#document, typed)
    const before = this.#document.version
    const isChanged = isTaken && this.#document.apply(typed)
    if (isTaken) for (const one of sealed) if (!isCovered(one.changes, before)) this.#heard.set(one.seal, one)
    const own = this.#document.version
    if (version > this.#version && version !== this.#doubted) void this.#look(version)
    if (!crdtCovers(own, known)) {
      this.#missing = known
      this.#asks = 0
      this.#askSoon()
    } else if (digest !== undefined && crdtCovers(known, own) && digest !== this.#document.digest()) void this.#reload()
    if (ask) this.#answer(from, known)
    // Who typed it leaves without a question once somebody has it.
    if (isChanged && this.#isFirst(from)) this.#later("confirm", CONFIRM_WAIT, () => this.#say({}))
    if (isChanged) this.#context.changed(false)
  }

  #askSoon(): void {
    this.#later("ask", ASK_WAIT, () => {
      if (!this.#missing || crdtCovers(this.#document.version, this.#missing) || this.#asks++ >= ASKS_MAX) return
      this.#say({ ask: true })
      this.#askSoon()
    })
  }

  /** Answers one who asked with one's own changes, and as the first of the tabs with those of who left; what is stored they read themselves. */
  #answer(from: string, known: CrdtVersion): void {
    const lacks = this.#document.since(higher(known, this.#stored.version))
    const own = changesIn(lacks.filter(({ s }) => this.#isOwn(s)))
    const left = this.#isFirst(from) ? this.#leftBehind(higher(known, this.#stored.version)) : []
    for (const changes of own) this.#say({ answer: true, ...(changes.length ? { changes } : {}) })
    // Each was as much as a message holds already, so one's own do not go with them.
    for (const relayed of partsOf(left, ({ changes }) => changes))
      if (relayed.length) this.#say({ answer: true, relayed })
  }

  /** Reads the rows after those that are here. `told` is the version somebody said there is. */
  #look(told = -1): Promise<void> {
    const known = { doc: this.#doc, after: this.#version }
    return (this.#looking ??= this.#load(known)
      .then((found) => {
        if (!found) return
        if (found.version < told) this.#doubted = told
        this.#adopt(found.changes, found.version)
      })
      .finally(() => (this.#looking = undefined)))
  }

  async #load(known?: { doc: string; after: number }): Promise<TypingDocument | undefined> {
    const found = await this.#context.load(known).catch(() => undefined)
    if (!found || this.#isOver) return undefined
    if (found.doc === this.#doc && found.form === TYPING_FORM) return found
    this.#stop()
    this.#context.ended()
    return undefined
  }

  /** Takes the rows of the entry up to `version`. What is stored stands, also where somebody else wrote it in the name of a site. */
  #adopt(rows: readonly TypingRow[], version: number): void {
    if (version <= this.#version || this.#isOver) return
    const before = this.#stored
    this.#stored = rowsIn(before.fork(STORED), rows)
    this.#version = version
    this.#steps = this.#unsavedSteps()
    for (const [seal, { changes }] of this.#heard)
      if (isCovered(changes, this.#stored.version)) this.#heard.delete(seal)
    const forged = forgedSites(this.#stored.since(before.version), this.#document.since(before.version))
    if (forged.size) this.#rebuild(before, (site) => forged.has(site))
    else if (this.#document.apply(this.#stored.since(before.version))) this.#context.changed(false)
  }

  /**
   * Two tabs that know the same have different documents: this one begins again with what is stored. What is typed and not stored stays, also
   * of those who left, as no other tab may have it.
   */
  async #reload(): Promise<void> {
    if (Date.now() - this.#reloaded < ASK_WAIT * ASKS_MAX) return
    this.#reloaded = Date.now()
    const found = await this.#load()
    if (!found || found.version < this.#version) return
    const before = this.#stored
    this.#stored = rowsIn(new CrdtDocument(STORED), found.changes)
    this.#version = found.version
    const forged = forgedSites(this.#stored.since(), this.#document.since())
    this.#rebuild(before, (site) => forged.has(site))
    this.#say({ ask: true })
  }

  /**
   * Makes the document of what is stored and what is typed, without the changes `isOut` says. One's own that would be lost with them are made
   * once more, beside what is stored now, as those of the next site.
   */
  #rebuild(before: CrdtDocument, isOut: (site: string) => boolean): void {
    const old = this.#document
    const typed = old.since(before.version).filter(({ s }) => !isOut(s))
    const next = this.#stored.fork(old.site)
    next.apply(typed)
    const isWhole = Object.entries(old.version).every(
      ([site, end]) => !this.#isOwn(site) || (!isOut(site) && (next.version[site] ?? 0) >= end),
    )
    if (isWhole) this.#document = next
    else {
      const others = typed.filter(({ s }) => !this.#isOwn(s))
      do this.#sites++
      while (this.#stored.version[`${this.#tab}.${this.#sites}`])
      const then = before.fork(`${this.#tab}.${this.#sites}`)
      then.apply(others)
      const own = mergeBody(then, bodyOf(old))
      this.#document = this.#stored.fork(then.site)
      this.#document.apply([...others, ...own])
      this.#steps = own.length ? [{ end: this.#document.version[then.site] ?? 0 }] : []
      this.#sent = 0
      this.#caret = undefined
    }
    this.#context.changed(!isWhole)
    this.#soon()
  }
}
