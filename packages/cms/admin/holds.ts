import type { EntryPresence } from "../src/server/admin/holds.ts"
import type { Fetcher } from "./api.ts"
import { el } from "./dom.ts"

/** How long a stream is read before the next one is asked for; the server ends it 15 s later. */
export const RENEW = 30_000
/** The first wait after a stream that could not be read; each next one is twice as long, up to `RENEW`. */
const FIRST_RETRY = 1000
/** How long the caret stays in a field before it is asked for, so a tab through the form asks for the last one alone. */
export const CLAIM_WAIT = 200
/** A field nobody typed in for this long is free again. */
export const IDLE = 300_000
/** A tab hidden for this long reads no stream: it holds nothing, and a browser opens few connections to one host. */
export const HIDDEN = 60_000

const TYPED = ["focusin", "input", "keydown"]

export interface EntryHoldsContext {
  doc: Document
  fetcher: Fetcher
  /** What holds the fields. */
  host: HTMLElement
  /** The fields one member holds at a time, by name: the keys of `data`, `body` and `path`. */
  fields: ReadonlyMap<string, HTMLElement>
  /** The address of `POST c/<collection>/<id>/presence`. */
  url: string
}

export interface EntryHolds {
  /** Who else has the entry open. */
  element: HTMLElement
  /** A save was stored: a field the caret has left is free. */
  saved(): void
  leave(): void
}

/** Calls `take` with the data of each event of `body` without a name, as `createEventStream` writes them. */
async function readEvents(body: ReadableStream<Uint8Array>, take: (data: unknown) => void): Promise<void> {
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
      if (data.length && !lines.some((line) => line.startsWith("event: "))) take(JSON.parse(data.join("\n")))
    }
  }
}

/** Whether a refusal is one another try can end: the server is busy or gone, not one that says no. */
const mayPass = (status: number) => status >= 500 || status === 408 || status === 429

const nameOf = (element: HTMLElement, field: string) =>
  element.querySelector("label, legend, .cms-label")?.textContent || field

/**
 * Who else has the entry open, and the field each member edits: this tab holds the field the caret is in, and one another member holds is
 * named beside it and takes no edit. Where the server keeps no list the editor is as it is without: the version of the entry guards its saves.
 */
export function entryHolds({ doc, fetcher, host, fields, url }: EntryHoldsContext): EntryHolds {
  const element = el(doc, "p", { class: "cms-here", role: "status" })
  const signs = new Map<string, HTMLElement>()
  let shown: EntryPresence = { others: [], holds: null }
  /** The field the caret is in, held once the server says so. */
  let field: string | undefined
  let live: AbortController | undefined
  let pending: AbortController | undefined
  let isOver = false
  let retryAfter = FIRST_RETRY
  let next: ReturnType<typeof setTimeout> | undefined
  let idle: ReturnType<typeof setTimeout> | undefined
  let hidden: ReturnType<typeof setTimeout> | undefined

  const holderOf = (name: string) => shown.others.find((other) => other.fields.includes(name))?.name

  /** A field the caret is in stays open until the caret leaves it, so nothing takes the focus away. */
  const close = () => {
    for (const [name, control] of fields)
      control.toggleAttribute("inert", holderOf(name) !== undefined && !control.contains(doc.activeElement))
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
      const added = el(doc, "p", { class: "cms-held" }, [text])
      control.before(added)
      signs.set(name, added)
    }
    close()
  }
  const isBlocked = () => field !== undefined && holderOf(field) !== undefined

  const stop = () => {
    clearTimeout(next)
    pending?.abort()
    live?.abort()
    pending = live = undefined
    show({ others: [], holds: null })
  }
  const ask = (after = 0) => {
    clearTimeout(next)
    if (!isOver) next = setTimeout(() => void read(), after)
  }
  const read = async () => {
    pending?.abort()
    const own = new AbortController()
    pending = own
    const sent = field
    try {
      const response = await fetcher(url, {
        method: "POST",
        credentials: "same-origin",
        headers: { accept: "text/event-stream", "content-type": "application/json" },
        body: JSON.stringify(sent === undefined ? {} : { field: sent }),
        signal: own.signal,
      })
      if (own !== pending) return
      const isStream = response.headers.get("content-type")?.startsWith("text/event-stream")
      if (response.ok ? !isStream : !mayPass(response.status)) return leave()
      if (response.ok && response.body)
        await readEvents(response.body, (data) => {
          if (own === pending) {
            live?.abort()
            live = own
            pending = undefined
            retryAfter = FIRST_RETRY
            ask(field === sent ? RENEW : CLAIM_WAIT)
          }
          if (own !== live) return
          const wasBlocked = isBlocked()
          show(data as EntryPresence)
          if (wasBlocked && !isBlocked() && shown.holds !== field) ask()
        })
    } catch {
      // the connection is lost, or this stream was left for the next one
    }
    if (own !== live && own !== pending) return
    if (own === live) {
      live = undefined
      show({ others: [], holds: null })
      if (pending) return
    } else pending = undefined
    ask(retryAfter)
    retryAfter = Math.min(retryAfter * 2, RENEW)
  }
  const claim = (name: string | undefined) => {
    if (name === field) return
    field = name
    if (live || pending) ask(CLAIM_WAIT)
  }
  const fieldAt = (target: EventTarget | null) =>
    [...fields].find(([, control]) => control.contains(target as Node | null))?.[0]
  const typed = ({ target }: Event) => {
    const name = fieldAt(target)
    if (name === undefined) return
    claim(name)
    clearTimeout(idle)
    idle = setTimeout(() => claim(undefined), IDLE)
  }
  const left = () => void setTimeout(close)
  const seen = () => {
    clearTimeout(hidden)
    if (doc.visibilityState === "hidden") hidden = setTimeout(stop, HIDDEN)
    else if (!live && !pending) ask()
  }
  const leave = () => {
    if (isOver) return
    isOver = true
    clearTimeout(idle)
    clearTimeout(hidden)
    for (const name of TYPED) host.removeEventListener(name, typed, { capture: true })
    host.removeEventListener("focusout", left)
    doc.removeEventListener("visibilitychange", seen)
    stop()
  }

  for (const name of TYPED) host.addEventListener(name, typed, { capture: true })
  host.addEventListener("focusout", left)
  doc.addEventListener("visibilitychange", seen)
  seen()
  return {
    element,
    saved: () => {
      if (fieldAt(doc.activeElement) === undefined) claim(undefined)
    },
    leave,
  }
}
