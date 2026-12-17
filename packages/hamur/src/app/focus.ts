import { hashId } from "./scroll.ts"

export type NavigationFocus = "heading" | "root" | "none"

const NOT_TEXT = new Set(["button", "submit", "reset", "checkbox", "radio", "range", "color", "file", "image"])
const TEXT_ROLES = new Set(["textbox", "searchbox", "combobox"])
const FOCUSABLE =
  'a[href],area[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,iframe,[tabindex],[contenteditable]:not([contenteditable="false"])'

/** An element the user types into: a text-like `input`, `textarea`, `select`, a `contenteditable` host or part of one, or a `textbox`, `searchbox` or `combobox` role. */
export function isTextEntry(element: Element | null | undefined): boolean {
  if (!element || typeof element.getAttribute !== "function") return false
  const tag = element.localName
  if (tag === "input") return !NOT_TEXT.has((element.getAttribute("type") ?? "text").trim().toLowerCase())
  if (tag === "textarea" || tag === "select") return true
  if (element.closest?.('[contenteditable]:not([contenteditable="false"])')) return true
  return TEXT_ROLES.has((element.getAttribute("role") ?? "").trim().split(/\s+/)[0]!.toLowerCase())
}

/** The element with the focus, down through the shadow roots of web components. */
export function deepActive(): Element | null {
  let active = document.activeElement
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement
  return active ?? null
}

/** Focuses `element` without scrolling; one that is not focusable gets `tabindex="-1"` for as long as it holds the focus. True when it took the focus. */
function focusElement(element: Element, makeFocusable: boolean): boolean {
  const focus = (element as Element & Partial<Pick<HTMLElement, "focus">>).focus
  if (typeof focus !== "function") return false
  let given = false
  if (makeFocusable && !element.matches?.(FOCUSABLE)) {
    element.setAttribute("tabindex", "-1")
    given = true
  }
  const drop = () => {
    element.removeEventListener("blur", drop)
    element.removeAttribute("tabindex")
  }
  if (given) element.addEventListener("blur", drop)
  focus.call(element, { preventScroll: true })
  const took = deepActive() === element
  if (given && !took) drop()
  return took
}

/** Each of `within` that matches `selector`, then its matching descendants, in order; the full list is read only when the first match cannot take the focus. */
function focusFirst(within: readonly Element[], selector: string, makeFocusable: boolean): boolean {
  for (const element of within) {
    if (element.matches?.(selector) && focusElement(element, makeFocusable)) return true
    const first = typeof element.querySelector === "function" ? element.querySelector(selector) : undefined
    if (first === null) continue
    if (first && focusElement(first, makeFocusable)) return true
    if (!element.querySelectorAll) continue
    for (const next of element.querySelectorAll(selector))
      if (next !== first && focusElement(next, makeFocusable)) return true
  }
  return false
}

export interface FocusInput {
  mode: "heading" | "root"
  hash: string
  /** The elements the update put on screen; empty when it patched the same DOM in place, which searches `root`. */
  entering: readonly Element[]
  root: Element
}

/** An app in an `<iframe>` the visitor is not using: its own navigation must not pull the keyboard out of the page around it. */
function inUnfocusedFrame(): boolean {
  const { parent } = globalThis as { parent?: unknown }
  return (
    parent !== undefined && parent !== globalThis && typeof document.hasFocus === "function" && !document.hasFocus()
  )
}

/**
 * The `#hash` target, then `[autofocus]` and the first `h1` among the entering elements, then the first `h1` of the root
 * (an update that patched the page in place adds only part of it), then the root. The first that takes the focus wins; `"root"` goes to the root.
 */
export function focusAfterNavigation({ mode, hash, entering, root }: FocusInput): void {
  if (inUnfocusedFrame()) return
  if (mode === "heading") {
    const id = hashId(hash)
    const target = id ? (document.getElementById(id) ?? document.getElementsByName(id)[0]) : undefined
    if (target && focusElement(target, true)) return
    const within = entering.length ? entering : [root]
    if (focusFirst(within, "[autofocus]", false) || focusFirst(within, "h1", true)) return
    if (entering.length && focusFirst([root], "h1", true)) return
  }
  focusElement(root, true)
}
