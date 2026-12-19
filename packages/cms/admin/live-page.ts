import type { DraftPage } from "hamur/adapter"
import type { MdNode, MdRoot } from "hamur/markdown"
import { markdownView, type MdView } from "hamur/markdown/internal"
import { el } from "./dom.ts"
import { replaceRange, widthOfNodes } from "../src/inline.ts"
import { listen, type AdminMessage, type PageMessage, type PlacedValue } from "./messages.ts"
import { inlineOf, pastedBlocks, pastedText, withoutInline } from "../src/paste.ts"
import { drawInline, readInline, selectIn, selectionIn, type Drawn } from "./text.ts"

const MARK = "data-hamur-edit"
/** How deep an entry is looked for in the data of the page. */
const DEPTH_MAX = 6
/** The elements that show a field without a text of their own. */
const NO_TEXT = "img, picture, video, audio, canvas, svg, iframe, object, embed, input, textarea, select, hr"
/** What a text edited in place does not take: a line of its own, and what the browser would put in as HTML. */
const REFUSED = new Set(["insertParagraph", "insertLineBreak", "insertFromDrop", "insertLink", "insertHorizontalRule"])

export interface LivePageContext {
  view: Window & typeof globalThis
  /** The window of the admin. */
  admin: Pick<Window, "postMessage">
  /** The app of the page, once its runtime runs; none on a page without one. */
  page(): DraftPage | undefined
  reload(): void
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null
/** The element that holds the whole text of a field: the marked one, or the one inside it, as in `<h1><em>Title</em></h1>`. */
function textHolder(marked: Element): Element | undefined {
  let one = marked
  while (one.childElementCount === 1 && one.firstElementChild!.textContent!.trim() === one.textContent!.trim())
    one = one.firstElementChild!
  return one.childElementCount || one.matches(NO_TEXT) ? undefined : one
}
const blocksIn = (root: MdRoot | undefined) => (root?.slice(2) ?? []) as MdNode[]

/** `value` with `field` set in each copy of the entry it holds; the same value when it holds none. */
function replaced(value: unknown, entry: string, field: string, next: unknown, depth = 0): unknown {
  if (!isObject(value) || depth > DEPTH_MAX) return value
  if (Array.isArray(value)) {
    const items = value.map((item) => replaced(item, entry, field, next, depth + 1))
    return items.some((item, index) => item !== value[index]) ? items : value
  }
  if (typeof value.collection === "string" && `${value.collection}/${value.id}` === entry)
    return field === "body" && !("body" in value) ? value : { ...value, [field]: next }
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return value
  const changed = Object.entries(value).flatMap(([key, item]) => {
    const own = replaced(item, entry, field, next, depth + 1)
    return own === item ? [] : [[key, own] as const]
  })
  return changed.length ? { ...value, ...Object.fromEntries(changed) } : value
}

/** The elements of Markdown nodes, made one by one, so no HTML is parsed; a component has no file here and shows its content. */
function drawn(doc: Document, views: readonly MdView[]): Array<Node | string> {
  return views.flatMap((view): Array<Node | string> => {
    if (typeof view === "string") return [view]
    if ("html" in view) return []
    const children = drawn(doc, view.children)
    if ("component" in view) return [el(doc, "div", {}, children)]
    const attributes = Object.entries(view.attrs).map(([name, value]) => [name, value === true ? "" : value])
    return [el(doc, view.tag, Object.fromEntries(attributes), children)]
  })
}

/**
 * The page in the frame of the live preview. An edit of the form is put into the data the page was rendered with, and the UI library
 * renders it as any other change; where no app runs, or none holds the entry, the marked elements are changed themselves. A click on a
 * marked element of the open entry tells the admin its field. A save loads the page again, which then shows what a reader gets. Returns
 * what to call when the app of the page runs later than this, so it gets what the form holds too.
 */
export function livePage({ view, admin, page, reload }: LivePageContext): () => void {
  const doc = view.document
  let entry: string | undefined
  let body: MdRoot | undefined
  let clicked: HTMLElement | undefined
  let placed: { host: HTMLElement; end(): void } | undefined
  const held = new Map<string, unknown>()
  let isPressed = false
  let isWaiting = false
  let placing: (() => void) | undefined
  /** Set while the app paints other `load` data, which takes the elements on the page out with some libraries. */
  let painting: Promise<void> | undefined

  const say = (message: PageMessage) => admin.postMessage(message, view.location.origin)
  const marked = (field: string) =>
    [...doc.querySelectorAll<HTMLElement>(`[${MARK}]`)].filter((one) => one.getAttribute(MARK) === `${entry}#${field}`)

  const drawBody = (host: HTMLElement, next: MdRoot) => {
    const kept = new Map<string, Element[]>()
    const before = blocksIn(body)
    const markedIn = before.map((_, index) => marked(`body.children[${index}]`).find((one) => host.contains(one)))
    // A component need not write the mark it is given; its element is the one at its place while every block has exactly one.
    const places = before.flatMap((node, index) => (typeof node === "string" || node[0] === "html" ? [] : [index]))
    const isPlaced =
      host.children.length === places.length &&
      places.every((index, at) => !markedIn[index] || markedIn[index] === host.children[at])
    for (const [index, node] of before.entries()) {
      const own = markedIn[index] ?? (isPlaced ? host.children[places.indexOf(index)] : undefined)
      const key = JSON.stringify(node)
      if (own) kept.set(key, [...(kept.get(key) ?? []), own])
    }
    host.replaceChildren(
      ...blocksIn(next).flatMap((node, index) => {
        const own = kept.get(JSON.stringify(node))?.shift()
        const nodes = own ? [own] : drawn(doc, markdownView(node))
        for (const one of nodes)
          if (one instanceof view.Element) one.setAttribute(MARK, `${entry}#body.children[${index}]`)
        return nodes
      }),
    )
  }

  const patch = (field: string, value: unknown) => {
    if (field === "body") {
      for (const host of marked("body")) drawBody(host, value as MdRoot)
      body = value as MdRoot
      return
    }
    const start = `${entry}#`
    for (const one of doc.querySelectorAll<HTMLElement>(`[${MARK}]`)) {
      const mark = one.getAttribute(MARK)!
      const [own, ...path] = mark.startsWith(start) ? mark.slice(start.length).split(".") : []
      const holder = own === field ? textHolder(one) : undefined
      if (!holder) continue
      const shown = path.reduce<unknown>((at, key) => (isObject(at) ? at[key] : undefined), value)
      if (!isObject(shown)) holder.textContent = String(shown ?? "")
    }
  }

  /** Whether a component on the page renders the entry from the app's data, which now holds `value`. */
  const isRendered = (field: string, value: unknown): boolean => {
    const shown = page()
    if (!shown) return false
    const { asyncData } = shown.app
    const mounted = new Set(asyncData.hookedKeys())
    let isShown = false
    for (const key of asyncData.keys()) {
      const data = asyncData.get(key)?.data
      const next = replaced(data, entry!, field, value)
      if (next === data) continue
      asyncData.setData(key, next)
      isShown ||= mounted.has(key)
    }
    const loaded = shown.data()
    const next = replaced(loaded, entry!, field, value) as Record<string, unknown>
    if (next === loaded) return isShown
    const painted: Promise<void> = shown.show(next).then(() => {
      if (painting === painted) painting = undefined
    })
    painting = painted
    return true
  }

  const edit = (field: string, value: unknown) => {
    if (isRendered(field, value)) {
      if (field === "body") body = value as MdRoot
    } else patch(field, value)
  }

  const applyHeld = () => {
    isWaiting = false
    const edits = [...held]
    held.clear()
    for (const [field, value] of edits) edit(field, value)
  }
  const applyLater = () =>
    view.setTimeout(() => {
      if (!placed && !isPressed) applyHeld()
    })
  // A press on another element ends the edit in place before its click, and a browser sends no click to an element that was taken out
  // since the press; so what is held waits for the release, or for a move with no button down where the release was not told.
  doc.addEventListener("mousedown", () => void (isPressed = true), { capture: true })
  for (const name of ["mouseup", "dragend", "mousemove"])
    doc.addEventListener(
      name,
      (event) => {
        if (!isPressed || (name === "mousemove" && (event as MouseEvent).buttons)) return
        isPressed = false
        if (isWaiting) applyLater()
      },
      { capture: true },
    )

  /** Makes the marked element editable until it loses the focus; its own nodes are put back then, so the library finds what it made. */
  const place = (field: string, value: PlacedValue) => {
    placed?.end()
    const isClicked = clicked?.isConnected && clicked.getAttribute(MARK) === `${entry}#${field}`
    const host = isClicked ? clicked! : marked(field)[0]
    if (!host) return applyHeld()
    const nodes = [...host.childNodes]
    const { whiteSpace } = host.style
    const drawnBy: Drawn = new WeakMap()
    const isText = typeof value === "string"
    const draw = (inline: readonly MdNode[]) => drawInline(doc, host, inline, drawnBy, () => false)
    const tell = () => {
      const now = isText ? (host.textContent ?? "") : readInline(host, drawnBy)
      say({ type: "hamur-cms:edited", entry: entry!, field, value: now })
    }
    const paste = (event: Event) => {
      event.preventDefault()
      const at = selectionIn(host, drawnBy)
      const inline = inlineOf(blocksOfPaste((event as ClipboardEvent).clipboardData))
      if (!at || !inline.length) return
      draw(replaceRange(readInline(host, drawnBy), at.start, at.end, inline))
      const end = at.start + widthOfNodes(inline)
      selectIn(host, end, end, drawnBy)
      tell()
    }
    const key = (event: Event) => {
      const { key: name, isComposing } = event as KeyboardEvent
      if (isComposing || (name !== "Enter" && name !== "Escape")) return
      event.preventDefault()
      end()
      applyHeld()
    }
    const leave = () => {
      end()
      isWaiting = true
      if (!isPressed) applyLater()
    }
    const refuse = (event: Event) => {
      if (event.type === "drop" || REFUSED.has((event as InputEvent).inputType)) event.preventDefault()
    }
    const listeners: Array<[string, (event: Event) => void]> = [
      ["input", tell],
      ["keydown", key],
      ["beforeinput", refuse],
      ["drop", refuse],
      ["focusout", leave],
      // A plain text takes the browser's own paste, which is of text alone.
      ...(isText ? [] : [["paste", paste] as [string, (event: Event) => void]]),
    ]
    const end = () => {
      if (placed?.host !== host) return
      placed = undefined
      for (const [name, run] of listeners) host.removeEventListener(name, run)
      host.removeAttribute("contenteditable")
      host.style.whiteSpace = whiteSpace
      if (!host.getAttribute("style")) host.removeAttribute("style")
      host.replaceChildren(...nodes)
    }
    placed = { host, end }
    if (isText) host.textContent = value
    else draw(value)
    host.setAttribute("contenteditable", isText ? "plaintext-only" : "true")
    // Where white space collapses a browser types a no-break space at the end of a text.
    host.style.whiteSpace = "pre-wrap"
    for (const [name, run] of listeners) host.addEventListener(name, run)
    const at = isText ? value.length : widthOfNodes(value)
    selectIn(host, at, at, drawnBy)
  }

  const blocksOfPaste = (data: DataTransfer | null): MdNode[] => {
    const html = data?.getData("text/html") ?? ""
    try {
      // Under `require-trusted-types-for` this takes no string, and the one policy of the page is the app's: the text is pasted plain.
      const blocks =
        html === "" ? [] : pastedBlocks(new view.DOMParser().parseFromString(withoutInline(html), "text/html").body)
      if (blocks.length) return blocks
    } catch {}
    return pastedText(data?.getData("text/plain") ?? "")
  }

  listen<AdminMessage>(
    view,
    () => admin,
    (message) => {
      if (placed && !placed.host.isConnected) {
        placed.end()
        applyHeld()
      }
      if (message.type === "hamur-cms:start") {
        placing = undefined
        placed?.end()
        applyHeld()
        entry = message.entry
        body = message.body
      } else if (message.entry !== entry) return
      else if (message.type === "hamur-cms:place") {
        placing = undefined
        placed?.end()
        const run = () => place(message.field, message.value)
        const isBehind = !isPressed && held.size > 0
        // What was typed into the text before shows first, and the library may draw the next one again for it.
        if (isBehind) applyHeld()
        if (!isBehind && !painting) return run()
        placing = run
        void Promise.resolve(painting).then(() =>
          view.setTimeout(() => {
            if (placing === run) run()
          }),
        )
      } else if (message.type === "hamur-cms:saved") reload()
      else if (placed || isWaiting) held.set(message.field, message.value)
      else edit(message.field, message.value)
    },
  )

  doc.addEventListener(
    "click",
    (event) => {
      const target = event.target as Element
      if (placed?.host.contains(target)) {
        if (target.closest("a")) event.preventDefault()
        return
      }
      const host = target.closest<HTMLElement>(`[${MARK}]`)
      const mark = host?.getAttribute(MARK) ?? ""
      if (!host || entry === undefined || !mark.startsWith(`${entry}#`)) return
      if (event.ctrlKey || event.metaKey || event.shiftKey) return
      event.preventDefault()
      clicked = host
      const field = mark.slice(entry.length + 1)
      say({ type: "hamur-cms:select", entry, field, ...(host.matches(NO_TEXT) ? { isFixed: true } : {}) })
    },
    { capture: true },
  )

  const ready = () => say({ type: "hamur-cms:ready" })
  let isHooked = false
  const join = () => {
    const hooks = page()?.app.hooks
    if (hooks && !isHooked) hooks.hook("page:finish", ready)
    isHooked ||= hooks !== undefined
    ready()
  }
  join()
  return join
}
