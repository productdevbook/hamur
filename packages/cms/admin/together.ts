import {
  crdtContent,
  crdtCovers,
  crdtHash,
  CrdtReplica,
  type CrdtNode,
  type CrdtOp,
  type CrdtStep,
  type CrdtVersion,
} from "hamur/markdown/internal"

/** How long what is typed waits for more of it before it is sent. */
export const SEND_WAIT = 250
/** How long a change that is missing may still come by itself before the others are asked for it. */
export const ASK_WAIT = 1000
/** How long each next tab waits for the one before it to answer. */
const TURN = 300
/** A tab that said nothing for this long is gone; each says it is there every 30 s. */
const GONE = 75_000
/** The longest wait before a message that was not sent is tried again. */
const RETRY_MAX = 30_000
/** How long a save waits until the others know of it. */
const TELL_MAX = 2000
/** How often one thing is asked for in vain. */
const ASKS_MAX = 5
/** The characters of changes one message has. */
const PART = 200_000
/** The versions of the entry, and the saves under way, that are kept. */
const KEPT = 20
/** The form of a message; a tab of a deployment with another one is not heard. */
const FORM = 1

/** A place in a text: its node and the character before it. */
type Place = readonly [id: string, unit: string]
/** A version of the entry, and how far the changes it has in its body go. */
type Stored = readonly [version: number, at: CrdtVersion]

/** What one tab tells the others. */
export interface TypingMessage {
  form: number
  /** Which shared document: the body it began with. */
  doc: string
  /** How far the sender knows the changes. */
  known: CrdtVersion
  stored: Stored
  ops?: readonly CrdtOp[]
  digest?: string
  caret?: Place
  /** What `known` does not have is wanted. */
  ask?: true
  /** `ops` is what somebody asked for. */
  answer?: true
  /** The sender has another document still and takes this one over. */
  joins?: true
  /** A save of the body as it is with these changes is under way. */
  saving?: CrdtVersion
  bye?: true
}

/** Another member who types in the body. */
export interface Peer {
  from: string
  name: string
  caret: { id: string; offset: number } | undefined
}

export interface TogetherContext {
  /** Another name for each page that is open. */
  tab: string
  /** The version of the entry, and its body. */
  version: number
  tree: CrdtNode
  /** Sends a message to the others; `isLast` as the page closes. Gives whether it was sent. */
  send(message: TypingMessage, isLast: boolean): Promise<boolean>
  /** Others changed the document; when `isNew` it is another one, with other ids, and no step can be undone in it. */
  changed(isNew: boolean): void
  /** Others came, left or moved their caret. */
  moved(): void
  /** The entry was stored by someone who does not type here: read it again and give it to `found`. */
  reread(): void
}

interface Known {
  name: string
  doc: string
  caret: Place | undefined
  at: number
}

/** A document of others this tab takes over. */
interface Joining {
  doc: string
  replica: CrdtReplica
  /** Where the version stored here is in it. */
  at: CrdtVersion | undefined
  asks: number
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const isVersion = (value: unknown): value is CrdtVersion => isRecord(value) && Object.values(value).every(isCount)

/** A message another tab sent, `undefined` for what is none; the changes in it are checked as they are applied. */
function read(event: unknown): { from: string; name: string; message: TypingMessage } | undefined {
  if (!isRecord(event) || !isRecord(event.message)) return undefined
  const { from, name, message } = event
  const { form, doc, known, stored, ops, digest, caret, saving } = message
  if (typeof from !== "string" || typeof name !== "string" || form !== FORM || typeof doc !== "string") return undefined
  if (!isVersion(known) || !Array.isArray(stored) || !isCount(stored[0]) || !isVersion(stored[1])) return undefined
  if (ops !== undefined && !Array.isArray(ops)) return undefined
  if (digest !== undefined && typeof digest !== "string") return undefined
  if (saving !== undefined && !isVersion(saving)) return undefined
  const isPlace = Array.isArray(caret) && caret.length === 2 && caret.every((one) => typeof one === "string")
  if (caret !== undefined && !isPlace) return undefined
  return { from, name, message: message as unknown as TypingMessage }
}

const tabOf = (from: string) => from.slice(from.indexOf(".") + 1)
const versionText = (version: CrdtVersion) =>
  JSON.stringify(Object.entries(version).sort(([a], [b]) => (a < b ? -1 : 1)))

/** Whether the document `a` began before `b`: from an older version of the entry. */
function isBefore(a: string, b: string): boolean {
  const [x, y] = [Number.parseInt(a), Number.parseInt(b)]
  return x === y ? a < b : x < y
}

/** What both have. */
const lower = (a: CrdtVersion, b: CrdtVersion): CrdtVersion =>
  Object.fromEntries(Object.entries(a).flatMap(([site, end]) => (b[site] ? [[site, Math.min(end, b[site])]] : [])))

/** `ops` in parts a message can have. */
function partsOf(ops: readonly CrdtOp[]): CrdtOp[][] {
  const parts: CrdtOp[][] = [[]]
  let size = 0
  for (const op of ops) {
    const own = JSON.stringify(op).length
    if (size && size + own > PART) {
      parts.push([])
      size = 0
    }
    parts.at(-1)!.push(op)
    size += own
  }
  return parts
}

/**
 * The body of an entry as several type in it at once. Each tab has the whole document and sends its changes to the others; one that missed some,
 * or comes later, asks for them. The entry is saved by whoever presses "Save", with the version of the entry as ever: every tab knows which
 * changes each stored version has, so it takes a save of the others for what it is, and puts one made elsewhere beside what is typed here.
 */
export class Together {
  readonly #context: TogetherContext
  #replica: CrdtReplica
  #doc: string
  #stored: Stored
  readonly #versions = new Map<number, CrdtVersion>()
  #saves: CrdtVersion[] = []
  readonly #peers = new Map<string, Known>()
  #joining: Joining | undefined
  #sites = 0
  /** How far this site's own changes are sent. */
  #sent = 0
  #caret: Place | undefined
  #isCaretNew = false
  #line: Promise<unknown> = Promise.resolve()
  #retry = ASK_WAIT
  /** What the others know that is missing here, and how often it was asked for. */
  #missing: CrdtVersion | undefined
  #asks = 0
  /** How far those know who asked and have no answer yet. */
  #owed: CrdtVersion | undefined
  #reread = -Infinity
  /** A version the others told of that the server did not have. */
  #doubted: number | undefined
  readonly #timers = new Map<string, ReturnType<typeof setTimeout>>()
  #isOver = false

  constructor(context: TogetherContext) {
    this.#context = context
    this.#replica = CrdtReplica.from(context.tree, this.#site())
    this.#doc = `${context.version}.${this.#replica.digest()}`
    this.#stored = [context.version, this.#replica.version]
    this.#versions.set(...this.#stored)
  }

  /** The version of the entry the document was stored as last. */
  get version(): number {
    return this.#stored[0]
  }

  /** The others, in the order they came. */
  get peers(): Peer[] {
    return this.#here().map(([from, { name, caret, doc }]) => ({
      from,
      name,
      caret: caret && doc === this.#doc ? { id: caret[0], offset: this.#replica.offset(...caret) } : undefined,
    }))
  }

  tree(): CrdtNode {
    return this.#replica.tree()
  }

  /** Makes the document `tree`. The step given back is for `undo`. */
  change(tree: CrdtNode): CrdtStep {
    const { step } = this.#replica.change(tree)
    this.#soon()
    return step
  }

  /** Takes back what is left of one's own `step`. */
  undo(step: CrdtStep): CrdtStep {
    const undone = this.#replica.undo(step)
    this.#soon()
    return undone.step
  }

  /** The caret is at `offset` in the text of `id`, or in none. */
  caret(place: { id: string; offset: number } | undefined): void {
    const next: Place | undefined = place && [place.id, this.#replica.anchor(place.id, place.offset)]
    if (next?.[0] === this.#caret?.[0] && next?.[1] === this.#caret?.[1]) return
    this.#caret = next
    this.#isCaretNew = true
    this.#soon()
  }

  /** A stream is open; `isGap` when it is the first, or something may have been missed since the last one. */
  open(isGap: boolean): void {
    void this.#say({ digest: this.#replica.digest(), ...(isGap ? { ask: true } : {}) })
  }

  /** Takes what another tab sent: the data of one event. What cannot be read changes nothing. */
  receive(event: unknown): void {
    const heard = read(event)
    if (!heard || this.#isOver) return
    const { from, name, message } = heard
    const { doc, caret, bye, joins } = message
    const isNew = !this.#peers.has(from)
    if (bye) this.#peers.delete(from)
    else this.#peers.set(from, { name, doc, caret, at: Date.now() })
    if (joins) {
      if (doc === this.#doc && !this.#joining) this.#owe(message.known)
    } else if (doc === this.#joining?.doc) this.#join(message)
    else if (doc === this.#doc) this.#take(tabOf(from), message)
    else this.#meet(message)
    if (isNew && !bye) this.#sayHere()
    this.#context.moved()
  }

  /** A save of `tree()` begins: `at` is for `saved`, and the save waits for `told`, so the others know the version it makes. */
  saving(): { at: CrdtVersion; told: Promise<unknown> } {
    const at = this.#replica.version
    this.#keep(at)
    if (!this.#here().length) return { at, told: Promise.resolve() }
    void this.#flush()
    const sent = this.#say({ saving: at })
    return { at, told: Promise.race([sent, new Promise((resolve) => setTimeout(resolve, TELL_MAX))]) }
  }

  /** The save of `at` was stored as `version`. */
  saved(version: number, at: CrdtVersion): void {
    this.#store([version, at])
    if (this.#here().length) void this.#say({})
  }

  /**
   * The entry is at `version` with the body `tree`, as it was read again after a save was refused or `reread` was called. A save of the others is
   * in the document already; one made elsewhere is put beside what is typed here.
   */
  async found(version: number, tree: CrdtNode): Promise<void> {
    if (this.#isOver || version === this.#stored[0]) return
    if (version < this.#stored[0] && this.#doubted !== this.#stored[0]) {
      this.#doubted = this.#stored[0]
      this.#context.reread()
      return
    }
    if (version < this.#stored[0]) this.#versions.delete(this.#stored[0])
    const known = this.#versions.get(version)
    if (known) {
      this.#stored = [version, known]
      return
    }
    if (version > this.#stored[0] && this.#here().some(([, { doc }]) => doc === this.#doc)) {
      void this.#say({ ask: true })
      await new Promise((resolve) => setTimeout(resolve, ASK_WAIT))
      if (this.#isOver || this.#stored[0] >= version) return
    }
    const content = crdtContent(tree)
    const own = this.#saves.findLast(
      (at) => crdtCovers(this.#replica.version, at) && crdtContent(this.#replica.fork("read", at).tree()) === content,
    )
    if (own) this.#store([version, own])
    else {
      const last = Math.max(...[...this.#versions.keys()].filter((one) => one < version))
      const at = this.#versions.get(last) ?? this.#stored[1]
      const site = `v${version}:${crdtHash(content)}:${crdtHash(versionText(at))}`
      const ops = this.#replica.merge(tree, at, site)
      const end = this.#replica.version[site]
      this.#store([version, end === undefined ? at : { ...at, [site]: end }])
      if (ops.length && this.#here().length) void this.#say({ ops })
      this.#context.changed(false)
    }
    this.#sayHere()
  }

  /** The page closes: what is not sent yet goes to the others. */
  leave(): void {
    if (this.#isOver) return
    const isHeard = this.#here().length > 0
    const ops = this.#unsent()
    this.#isOver = true
    for (const timer of this.#timers.values()) clearTimeout(timer)
    this.#timers.clear()
    // A message that waits its turn is not sent once the page is gone.
    if (isHeard)
      for (const part of partsOf(ops)) void this.#context.send({ ...this.#message(), ops: part, bye: true }, true)
  }

  #site(): string {
    return `${this.#context.tab}-${this.#sites++}`
  }

  /** The others that are there still. */
  #here(): Array<[string, Known]> {
    for (const [from, { at }] of this.#peers) if (Date.now() - at > GONE) this.#peers.delete(from)
    return [...this.#peers]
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
      form: FORM,
      doc: this.#doc,
      known: this.#replica.version,
      stored: this.#stored,
      ...(this.#caret ? { caret: this.#caret } : {}),
    }
  }

  /** Sends one message after the other; gives whether each was sent. */
  #post(message: TypingMessage): Promise<boolean> {
    const sent = this.#line.then(() => !this.#isOver && this.#context.send(message, false)).catch(() => false)
    this.#line = sent
    return sent
  }

  async #say(more: Partial<TypingMessage>): Promise<boolean> {
    const { ops, ...rest } = more
    const message = { ...this.#message(), ...rest }
    if (!ops?.length) return this.#post(message)
    const sent = await Promise.all(partsOf(ops).map((part) => this.#post({ ...message, ops: part })))
    return sent.every(Boolean)
  }

  /** Says soon that this tab is there, how far it is and what it stored. */
  #sayHere(): void {
    if (this.#here().length) this.#later("here", SEND_WAIT, () => void this.#say({ digest: this.#replica.digest() }))
  }

  #unsent(): CrdtOp[] {
    const { site, version } = this.#replica
    return this.#replica.since({ ...version, [site]: this.#sent })
  }

  #soon(wait = SEND_WAIT): void {
    if (this.#here().length) this.#later("send", wait, () => void this.#flush())
  }

  async #flush(): Promise<void> {
    const ops = this.#unsent()
    if (!ops.length && !this.#isCaretNew) return
    const { site, version } = this.#replica
    const before = this.#sent
    this.#sent = version[site] ?? 0
    this.#isCaretNew = false
    if (await this.#say({ ops })) {
      this.#retry = ASK_WAIT
      return
    }
    if (site === this.#replica.site) this.#sent = Math.min(this.#sent, before)
    this.#isCaretNew = true
    this.#soon(this.#retry)
    this.#retry = Math.min(this.#retry * 2, RETRY_MAX)
  }

  #keep(at: CrdtVersion): void {
    this.#saves = [...this.#saves, at].slice(-KEPT)
  }

  #store(stored: Stored): void {
    if (stored[0] < this.#stored[0] && this.#doubted !== this.#stored[0]) return
    this.#stored = stored
    this.#versions.set(...stored)
    for (const version of this.#versions.keys()) if (this.#versions.size > KEPT) this.#versions.delete(version)
    this.#joining = undefined
  }

  /** A message of this document. */
  #take(tab: string, { ops, known, stored, digest, saving, ask, answer }: TypingMessage): void {
    const isChanged = ops ? this.#replica.apply(ops) : false
    const { version } = this.#replica
    if (saving) this.#keep(saving)
    if (stored[0] > this.#stored[0] && stored[0] !== this.#doubted && crdtCovers(version, stored[1]))
      this.#store(stored)
    if (answer) {
      this.#owed = undefined
      clearTimeout(this.#timers.get("answer"))
      this.#timers.delete("answer")
    }
    if (!crdtCovers(version, known)) {
      this.#missing = known
      this.#asks = 0
      this.#askSoon()
    } else if (
      digest !== undefined &&
      tab < this.#context.tab &&
      crdtCovers(known, version) &&
      digest !== this.#replica.digest()
    )
      this.#begin(this.#doc)
    if (ask) this.#owe(known)
    if (isChanged) this.#context.changed(false)
  }

  /** A message of another document of the same entry: the one that began first is taken over by those who have the other. */
  #meet(message: TypingMessage): void {
    const [version] = message.stored
    if (version > this.#stored[0]) {
      if (Date.now() - this.#reread < ASK_WAIT * ASKS_MAX) return
      this.#reread = Date.now()
      this.#context.reread()
    } else if (version < this.#stored[0] || !isBefore(message.doc, this.#doc)) this.#sayHere()
    else {
      this.#begin(message.doc)
      this.#join(message)
    }
  }

  #askSoon(): void {
    this.#later("ask", ASK_WAIT, () => {
      if (!this.#missing || crdtCovers(this.#replica.version, this.#missing) || this.#asks++ >= ASKS_MAX) return
      void this.#say({ ask: true })
      this.#askSoon()
    })
  }

  /** Answers those who asked, unless a tab before this one does. */
  #owe(known: CrdtVersion): void {
    this.#owed = this.#owed ? lower(this.#owed, known) : known
    const before = this.#here().filter(([from, { doc }]) => doc === this.#doc && tabOf(from) < this.#context.tab)
    this.#later("answer", before.length * TURN, () => {
      const owed = this.#owed
      this.#owed = undefined
      if (owed) void this.#say({ ops: this.#replica.since(owed), answer: true })
    })
  }

  #begin(doc: string): void {
    this.#joining = { doc, replica: new CrdtReplica("read"), at: undefined, asks: 0 }
    this.#askJoin()
  }

  #askJoin(): void {
    const joining = this.#joining
    if (!joining) return
    if (joining.asks++ >= ASKS_MAX) {
      this.#joining = undefined
      return
    }
    const { doc, replica } = joining
    void this.#post({ ...this.#message(), doc, known: replica.version, joins: true, ask: true })
    this.#later("join", ASK_WAIT, () => this.#askJoin())
  }

  #join({ ops, known, stored }: TypingMessage): void {
    const joining = this.#joining!
    const { doc, replica } = joining
    if (ops) replica.apply(ops)
    if (stored[0] === this.#stored[0]) joining.at = stored[1]
    const { at } = joining
    if (!at || !Object.keys(known).length) return
    if (!crdtCovers(replica.version, known) || !crdtCovers(replica.version, at)) return
    const own = this.#replica
    let moved: CrdtOp[] = []
    if (doc === this.#doc) {
      moved = own.since().filter(({ s }) => s.startsWith(`${this.#context.tab}-`))
      replica.apply(moved)
    } else {
      // Two that leave one document for another at once move what is in it as the same site, so it is there once.
      const content = crdtHash(crdtContent(own.tree()))
      moved = replica.merge(own.tree(), at, `m:${content}:${crdtHash(versionText(at))}`)
    }
    this.#replica = replica.fork(this.#site())
    this.#doc = doc
    this.#sent = 0
    this.#caret = undefined
    this.#missing = undefined
    this.#saves = []
    this.#versions.clear()
    this.#stored = [this.#stored[0], at]
    this.#versions.set(...this.#stored)
    this.#joining = undefined
    if (moved.length) void this.#say({ ops: moved })
    this.#context.changed(true)
    this.#sayHere()
  }
}
