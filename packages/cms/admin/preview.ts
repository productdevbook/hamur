import type { MdNode, MdRoot } from "hamur/markdown"
import { documentProblem } from "../src/body.ts"
import type { AdminApi, Answer } from "./api.ts"
import { button, el } from "./dom.ts"
import type { Control, DocumentControl } from "./form.ts"
import { listen, type AdminMessage, type PageMessage, type PlacedValue } from "./messages.ts"
import { fieldOf, type JsonSchema } from "./schema.ts"

/** How long a page in the frame has to answer once it is loaded, before the panel says why it may not. */
const ANSWER_WAIT = 8000
const NO_ANSWER =
  "The page did not answer, so it does not follow the form. Its headers may keep it out of a frame, or it may redirect to another address"

export interface LivePreviewContext {
  doc: Document
  api: AdminApi
  /** What holds the form; the panel opens at its end. */
  host: HTMLElement
  schema: JsonSchema
  form: Control
  body?: DocumentControl | undefined
  entry(): { collection: string; id: string }
  /** The `path` of the page that shows the entry; none for its own. */
  page(): { path?: string }
  /** While a save runs no value is read, since the answer names its issues by the places in what was sent. */
  isBusy(): boolean
  failed(answer: Answer<unknown> & { ok: false }): void
  /** The page edits a text of the field `name`, a key of `data` or `body`. */
  placed(name: string): void
}

/** The fields of the entry as the form holds them, each as JSON. */
export type Fields = ReadonlyMap<string, string>

export interface LivePreview {
  open(): Promise<void>
  fields(): Fields
  /** The field, a key of `data` or `body`, whose text is open for an edit on the page; the form has what is typed there only with the next key. */
  placed(): string | undefined
  /** Tells the page of what changed since it was told last. */
  sync(): void
  /** `fields` are stored now; with `isMoved` the entry has another path than before, so the panel opens its page again. */
  saved(fields: Fields, isMoved?: boolean): void
  /** Stops following the frame as the editor is left; draft mode stays on. */
  leave(): void
}

const EMPTY: MdRoot = ["root", {}]
const BLOCK = /^body\.children\[(\d+)\]$/

/**
 * "Live preview": the page that shows the entry in a frame beside the form, in draft mode. Each edit of the form goes to the frame as a
 * message and nothing is stored; a click there goes to the field, and with "Edit in place" the text is edited there. What is edited
 * there comes back as a value of the form, so the form's own save stores it.
 */
export function livePreview(ctx: LivePreviewContext): LivePreview {
  const { doc, api, form, body } = ctx
  const view = doc.defaultView!

  const fields = (): Fields => {
    const data = (form.value() ?? {}) as Record<string, unknown>
    const found = new Map(
      Object.entries(data)
        .filter(([key, value]) => value !== undefined && key !== "id" && key !== "collection")
        .map(([key, value]) => [key, JSON.stringify(value)]),
    )
    return body ? found.set("body", JSON.stringify(body.value() ?? EMPTY)) : found
  }
  let stored = fields()
  let shown: Fields | undefined
  /** A save ended while the page was loading, which may have read the entry before it. */
  let isBehind = false
  let close: (() => void) | undefined
  let post: ((message: AdminMessage) => void) | undefined
  let isAsked = false
  let opens = 0
  let requests: Promise<unknown> = Promise.resolve()
  let placed: { field: string; block?: number } | undefined

  /** One request at a time, in the order of the clicks: each answer turns draft mode on or off, and the last one stays. */
  const send = <T>(method: "POST" | "DELETE", sent: object): Promise<Answer<T>> => {
    const answer = requests.then(() => api.send<T>(method, "preview", sent))
    requests = answer
    return answer
  }

  const entryName = () => {
    const { collection, id } = ctx.entry()
    return `${collection}/${id}`
  }

  const sync = () => {
    if (!post || !shown || ctx.isBusy()) return
    const now = fields()
    for (const field of new Set([...shown.keys(), ...now.keys()])) {
      const value = now.get(field)
      if (value === shown.get(field)) continue
      post({
        type: "hamur-cms:edit",
        entry: entryName(),
        field,
        value: value === undefined ? undefined : JSON.parse(value),
      })
    }
    shown = now
  }
  const ask = () => {
    if (isAsked || !post) return
    isAsked = true
    setTimeout(() => {
      isAsked = false
      sync()
    })
  }
  for (const name of ["input", "change", "checkedchange"]) ctx.host.addEventListener(name, ask, { capture: true })

  /** The control `field`, such as `seo.title`, names and its schema. */
  const controlOf = (field: string): { element: HTMLElement; schema: JsonSchema } | undefined => {
    let { element } = form
    let { schema } = ctx
    for (const key of field.split(".")) {
      const group = fieldOf(schema)
      const own = group.kind === "group" ? group.properties.find(([name]) => name === key)?.[1] : undefined
      const child = ([...element.children] as HTMLElement[]).find((one) => one.dataset.cmsField === key)
      if (!own || !child) return undefined
      element = child
      schema = own
    }
    return { element, schema }
  }
  const textInput = (field: string) => {
    const control = controlOf(field)
    const isText = control && ["text", "textarea"].includes(fieldOf(control.schema).kind)
    return isText ? control.element.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea") : null
  }

  const nameOf = (field: string) => /^[^.[]*/.exec(field)![0]
  /** Whether the field is read-only now, as another member edits it. */
  const isLocked = (field: string) =>
    (BLOCK.test(field) ? body?.element : controlOf(field)?.element)?.closest("[data-cms-locked]") != null

  const focus = (field: string) => {
    const index = BLOCK.exec(field)?.[1]
    if (body && (field === "body" || index !== undefined)) return body.texts?.focus(Number(index ?? 0))
    controlOf(field)
      ?.element.querySelector<HTMLElement>("input, textarea, select, [contenteditable=true], button, [tabindex]")
      ?.focus()
  }

  /** Has the page edit `field` where it is; false for one that is no plain text and no text of the body. */
  const place = (field: string): boolean => {
    if (isLocked(field)) return false
    const index = BLOCK.exec(field)?.[1]
    const text = index === undefined ? undefined : body?.texts?.at(Number(index))
    const value: PlacedValue | undefined = text?.inline ?? textInput(field)?.value
    if (value === undefined) return false
    sync()
    placed = text ? { field, block: text.id } : { field }
    post!({ type: "hamur-cms:place", entry: entryName(), field, value })
    ctx.placed(nameOf(field))
    return true
  }

  const take = (field: string, value: PlacedValue) => {
    if (placed?.field !== field) return
    if (isLocked(field)) {
      placed = undefined
      return focus(field)
    }
    const { block } = placed
    if (block !== undefined) {
      if (Array.isArray(value) && !documentProblem([...EMPTY, ["p", {}, ...value]], []))
        body!.texts!.put(block, value as MdNode[])
      return
    }
    const input = textInput(field)
    if (!input || typeof value !== "string") return
    input.value = value
    input.dispatchEvent(new view.Event("input", { bubbles: true }))
  }

  const reload = () => {
    isBehind = false
    shown = undefined
    post!({ type: "hamur-cms:saved", entry: entryName() })
  }

  const open = async () => {
    const { collection, id } = ctx.entry()
    const own = ++opens
    const answer = await send<{ url: string }>("POST", { collection, id, ...ctx.page() })
    if (own !== opens) return
    if (!answer.ok) return ctx.failed(answer)
    close?.()
    const frame = el(doc, "iframe", { title: `Live preview of ${id}` }) as HTMLIFrameElement
    const status = el(doc, "p", { class: "cms-hint", role: "status" })
    const inPlace = button(
      doc,
      "Edit in place",
      () => {
        const isOn = inPlace.native.getAttribute("aria-pressed") === "true"
        inPlace.native.setAttribute("aria-pressed", String(!isOn))
        status.textContent = isOn
          ? ""
          : "Click a text of the entry on the page to edit it there; Enter or Escape ends it"
      },
      { "aria-pressed": "false" },
    )
    const end = button(doc, "Close preview", async () => {
      const own = close
      opens++
      const answer = await send("DELETE", {})
      if (!answer.ok) return ctx.failed(answer)
      if (close === own) own?.()
    })
    const panel = el(doc, "aside", { class: "cms-preview", "aria-label": "Live preview" }, [
      el(doc, "div", { class: "cms-actions" }, [inPlace.element, end.element, status]),
      frame,
    ])
    let late: ReturnType<typeof setTimeout> | undefined
    frame.addEventListener("load", () => {
      clearTimeout(late)
      if (!shown) late = setTimeout(() => void (status.textContent = NO_ANSWER), ANSWER_WAIT)
    })
    const stop = listen<PageMessage>(
      view,
      () => frame.contentWindow,
      (message) => {
        if (message.type === "hamur-cms:ready") {
          clearTimeout(late)
          if (status.textContent === NO_ANSWER) status.textContent = ""
          const saved = stored.get("body")
          post!({
            type: "hamur-cms:start",
            entry: entryName(),
            ...(saved === undefined || !body ? {} : { body: JSON.parse(saved) as MdRoot }),
          })
          placed = undefined
          if (isBehind) return reload()
          shown = stored
          return sync()
        }
        if (message.entry !== entryName() || typeof message.field !== "string") return
        if (message.type === "hamur-cms:edited") return take(message.field, message.value)
        const isOn = inPlace.native.getAttribute("aria-pressed") === "true"
        if (!isOn || message.isFixed || !place(message.field)) focus(message.field)
      },
    )
    post = (message) => frame.contentWindow?.postMessage(message, view.location.origin)
    shown = undefined
    isBehind = false
    close = () => {
      clearTimeout(late)
      stop()
      panel.remove()
      close = post = shown = placed = undefined
    }
    frame.src = new URL(answer.data.url, doc.baseURI).href
    ctx.host.append(panel)
  }

  return {
    open,
    fields,
    // The edit on the page ends as the frame loses the focus.
    placed: () => (placed && doc.activeElement?.localName === "iframe" ? nameOf(placed.field) : undefined),
    sync,
    saved(now, isMoved) {
      stored = now
      if (!post) return
      if (isMoved) void open()
      else if (shown) reload()
      else isBehind = true
    },
    leave() {
      opens++
      close?.()
    },
  }
}
