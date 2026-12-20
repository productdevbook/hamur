import type { EntryPresence } from "../src/server/admin/holds.ts"
import type { Fetcher } from "./api.ts"
import { el } from "./dom.ts"
import { lockControl } from "./lock.ts"

/** How long a stream is read before the next one is asked for; the server ends it 15 s later. */
export const RENEW = 30_000
/** How long what the last stream said stays shown without another one: what a hold lasts on the server without its holder. */
export const LOST = 45_000
/** The first wait after a stream that could not be read; each next one is twice as long, up to `RENEW`. */
const FIRST_RETRY = 1000
/** How long the caret stays in a field before it is asked for, so a tab through the form asks for the last one alone. */
export const CLAIM_WAIT = 200
/** A field nobody typed in for this long is free again, unless it has something that is not saved. */
export const IDLE = 300_000
/** A tab hidden for this long with everything saved reads no stream: it holds nothing, and a browser opens few connections to one host. */
export const HIDDEN = 60_000

const TYPED = ["focusin", "input", "change", "checkedchange", "keydown"]
const NOBODY: EntryPresence = { others: [], holds: [] }

let signed = 0

export interface EntryHoldsContext {
  doc: Document
  fetcher: Fetcher
  /** What holds the fields. */
  host: HTMLElement
  /** The fields one member holds at a time, by name: the keys of `data` and `path`. */
  fields: ReadonlyMap<string, HTMLElement>
  /** Whether the field has something that is not saved: it is held until it is, or is as it was. */
  isEdited(field: string): boolean
  /** The address of `POST c/<collection>/<id>/presence`. */
  url: string
  /** What the tabs that type in the body tell each other comes with the stream. */
  share?: BodyShare | undefined
}

export interface BodyShare {
  /** The name the tab gave itself. */
  tab: string
  /** A stream is open and its first event says this; `isGap` unless it follows another one without a pause. */
  open(first: { version: number; shares: boolean }, isGap: boolean): void
  /** The data of an event another tab sent. */
  receive(data: unknown): void
  /** The tab is hidden with everything saved, and reads no stream until it is seen again. */
  away(): void
  /** No stream was open for a while; with `isOver` there will be none. */
  lost(isOver: boolean): void
  /** Whether the stream is read in a hidden tab too. */
  isNeeded(): boolean
}

export interface EntryHolds {
  /** Who else has the entry open. */
  element: HTMLElement
  /** `field` is edited somewhere else than in its control. */
  edit(field: string): void
  /** Another element shows `field` now, or the same one drew itself anew. */
  redrawn(field: string, control: HTMLElement): void
  /** A save was stored: a field the caret has left is free. */
  saved(): void
  leave(): void
}

/** Calls `take` with the data and the name of each event of `body`, as `createEventStream` writes them. */
async function readEvents(
  body: ReadableStream<Uint8Array>,
  take: (data: unknown, name: string | undefined) => void,
): Promise<void> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let text = ""
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    const events = (text + decoder.decode(value, { stream: true })).split("\n\n")
    text = events.pop()!
    for (const event of events) {
      const lines = event.split("\n")
      const data = lines.filter((line) => line.startsWith("data: ")).map((line) => line.slice(6))
      const name = lines.find((line) => line.startsWith("event: "))?.slice(7)
      if (data.length) take(JSON.parse(data.join("\n")), name)
    }
  }
}

const nameOf = (element: HTMLElement, field: string) =>
  element.querySelector("label, legend, .cms-label")?.textContent || field

/**
 * Who else has the entry open, and the fields each member edits: this tab holds the field the caret is in and those with something that is not
 * saved, and one another member holds is named beside it and read-only. One edited here before it was refused stays open, so nothing typed is
 * lost. Where the server keeps no list the editor is as it is without: the version of the entry guards its saves.
 */
export function entryHolds(ctx: EntryHoldsContext): EntryHolds {
  const { doc, fetcher, host, fields: given, isEdited, url, share } = ctx
  const element = el(doc, "p", { class: "cms-here", role: "status" })
  const fields = new Map(given)
  const signs = new Map<string, HTMLElement>()
  const locks = new Map<string, () => void>()
  let shown = NOBODY
  let caret: string | undefined
  let live: AbortController | undefined
  let pending: AbortController | undefined
  /** The fields the last request asked for, and those the next one is set to ask for, as JSON. */
  let asked: string | undefined
  let due: string | undefined
  let isOver = false
  let isKnown = false
  let isRefused = false
  let isLost = false
  let retryAfter = FIRST_RETRY
  let next: ReturnType<typeof setTimeout> | undefined
  let idle: ReturnType<typeof setTimeout> | undefined
  let hidden: ReturnType<typeof setTimeout> | undefined
  let lost: ReturnType<typeof setTimeout> | undefined
  let check: ReturnType<typeof setTimeout> | undefined

  const holderOf = (name: string) => shown.others.find((other) => other.fields.includes(name))?.name
  const wanted = () => [...fields.keys()].filter((name) => name === caret || isEdited(name))

  const unlock = (name: string) => {
    locks.get(name)?.()
    locks.delete(name)
  }
  const lock = () => {
    for (const [name, control] of fields) {
      const sign = signs.get(name)
      if (!sign || isEdited(name)) unlock(name)
      else if (!locks.has(name)) locks.set(name, lockControl(control, sign.id))
    }
  }
  const show = (presence: EntryPresence) => {
    shown = presence
    const names = presence.others.map(({ name }) => name)
    const here = names.length ? `${names.join(", ")} ${names.length === 1 ? "has" : "have"} this entry open too` : ""
    if (element.textContent !== here) element.textContent = here
    for (const [name, control] of fields) {
      const holder = holderOf(name)
      const sign = signs.get(name)
      if (holder === undefined) {
        sign?.remove()
        signs.delete(name)
        continue
      }
      const text = `${nameOf(control, name)}: ${holder} is editing this`
      if (sign) {
        if (sign.textContent !== text) sign.textContent = text
        continue
      }
      const added = el(doc, "p", { class: "cms-held", id: `cms-held-${++signed}` }, [text])
      control.before(added)
      signs.set(name, added)
    }
    lock()
  }

  const ask = (after = 0) => {
    clearTimeout(next)
    if (!isOver) next = setTimeout(() => void read(), after)
  }
  /** Asks for the fields wanted now, unless that is what the last request or the next one asks for; a lost stream is asked for with them anyway. */
  const claim = () => {
    const now = JSON.stringify(wanted())
    if (now === (due ?? asked) || !(live || pending)) return
    due = now
    ask(CLAIM_WAIT)
  }
  const forget = () => {
    clearTimeout(lost)
    lost = undefined
  }
  /** Without a stream what was said last stands for as long as a hold does. */
  const fade = () => {
    lost ??= setTimeout(() => {
      isLost = true
      if (isKnown) share?.lost(isRefused)
      if (isRefused) leave()
      else show(NOBODY)
    }, LOST)
  }
  const stop = () => {
    clearTimeout(next)
    forget()
    pending?.abort()
    live?.abort()
    pending = live = asked = due = undefined
    isLost = false
    show(NOBODY)
  }
  const read = async () => {
    pending?.abort()
    const own = new AbortController()
    pending = own
    if (!live) fade()
    const sent = wanted()
    asked = JSON.stringify(sent)
    due = undefined
    isRefused = false
    let since = Infinity
    let isEnded = false
    try {
      const response = await fetcher(url, {
        method: "POST",
        credentials: "same-origin",
        headers: { accept: "text/event-stream", "content-type": "application/json" },
        body: JSON.stringify({ ...(sent.length ? { fields: sent } : {}), ...(share ? { tab: share.tab } : {}) }),
        signal: own.signal,
      })
      if (own !== pending) return
      const isStream = response.headers.get("content-type")?.startsWith("text/event-stream")
      isRefused = response.ok ? !isStream : response.status < 500 && ![408, 429].includes(response.status)
      if (isRefused && (isLost || (response.status === 204 && !isKnown))) {
        if (isKnown) share?.lost(true)
        return leave()
      }
      if (response.ok && isStream && response.body) {
        await readEvents(response.body, (data, name) => {
          if (name !== undefined) {
            if (name === "typing" && own === live) share?.receive(data)
            return
          }
          if (own === pending) {
            const isGap = !live
            live?.abort()
            live = own
            pending = undefined
            since = Date.now()
            isKnown = true
            isLost = false
            retryAfter = FIRST_RETRY
            forget()
            due = undefined
            ask(RENEW)
            claim()
            const { version, shares } = data as EntryPresence
            if (version !== undefined) share?.open({ version, shares: shares === true }, isGap)
          }
          if (own !== live) return
          const blocked = sent.filter((name) => holderOf(name) !== undefined)
          show(data as EntryPresence)
          if (blocked.some((name) => holderOf(name) === undefined && !shown.holds.includes(name))) ask()
        })
        isEnded = true
      }
    } catch {
      // the connection is lost, or this stream was left for the next one
    }
    if (own !== live && own !== pending) return
    if (own === live) {
      live = undefined
      fade()
      if (pending) return
      // The timers of a hidden tab come late, and the stream may reach its end before the next one is asked for.
      if (isEnded && Date.now() - since >= RENEW) return read()
    } else pending = undefined
    ask(retryAfter)
    retryAfter = Math.min(retryAfter * 2, RENEW)
  }

  const fieldAt = (target: EventTarget | null) =>
    [...fields].find(([, control]) => control.contains(target as Node | null))?.[0]
  const edit = (name: string) => {
    const isMoved = name !== caret
    caret = name
    clearTimeout(idle)
    idle = setTimeout(() => {
      caret = undefined
      claim()
    }, IDLE)
    if (isMoved) claim()
  }
  const typed = ({ target, type }: Event) => {
    const name = fieldAt(target)
    if (name === undefined) return
    edit(name)
    if (type === "focusin" || type === "keydown") return
    // The control has its value only once the event has reached it.
    check ??= setTimeout(() => {
      check = undefined
      lock()
      claim()
    })
  }
  const hide = () => {
    caret = undefined
    if (!wanted().length && !share?.isNeeded()) {
      share?.away()
      return stop()
    }
    claim()
    hidden = setTimeout(hide, HIDDEN)
  }
  const seen = () => {
    clearTimeout(hidden)
    if (doc.visibilityState === "hidden") {
      hidden = setTimeout(hide, HIDDEN)
      return
    }
    const name = fieldAt(doc.activeElement)
    if (name !== undefined) edit(name)
    if (!live && !pending) ask()
  }
  const leave = () => {
    if (isOver) return
    isOver = true
    for (const timer of [idle, hidden, check]) clearTimeout(timer)
    for (const name of TYPED) host.removeEventListener(name, typed, { capture: true })
    doc.removeEventListener("visibilitychange", seen)
    stop()
  }

  for (const name of TYPED) host.addEventListener(name, typed, { capture: true })
  doc.addEventListener("visibilitychange", seen)
  seen()
  return {
    element,
    edit: (name) => {
      if (!isOver) edit(name)
    },
    redrawn: (name, control) => {
      unlock(name)
      fields.set(name, control)
      lock()
    },
    saved: () => {
      // In the frame of the live preview the caret is in the field edited in place there.
      if (fieldAt(doc.activeElement) === undefined && doc.activeElement?.localName !== "iframe") caret = undefined
      lock()
      claim()
    },
    leave,
  }
}
