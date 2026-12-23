import type { PlacedStyle } from "../runtime/lazy-styles.ts"
import { logClient } from "./client-log.ts"

/** A stylesheet of the document: a link, or a text written in place with `build.inlineStyles`. */
export const STYLESHEETS = 'link[rel="stylesheet"], style[data-hamur-href]'

export const sheetURL = (sheet: Element): string =>
  sheet.getAttribute("href") ?? sheet.getAttribute("data-hamur-href") ?? ""

/** By link: the one it took the place of, which stays until the next page is shown. */
const replaced = /* @__PURE__ */ new WeakMap<Element, Element>()
const outdated = /* @__PURE__ */ new WeakSet<Element>()

/** Whether another link with the URL of `sheet` stands where the page needs it. */
export const isOutdated = (sheet: Element): boolean => outdated.has(sheet)

/** Whether `sheet` took the place of another link, which stands until the next page is shown. */
export const replaces = (sheet: Element): boolean => outdated.has(replaced.get(sheet)!)

export const stylesheet = (url: string): Element | undefined =>
  Array.from(document.querySelectorAll(STYLESHEETS)).find((sheet) => sheetURL(sheet) === url && !outdated.has(sheet))

const loads = /* @__PURE__ */ new WeakMap<Element, { done: Promise<void>; end: () => void }>()

/** Settles once the link `createSheet` made loaded, failed or left the document; `undefined` when it did, and for a stylesheet the document came with. */
export const sheetLoad = (sheet: Element): Promise<void> | undefined => loads.get(sheet)?.done

/** Takes `sheet` out of the document. A browser fires neither `load` nor `error` for a link removed while it loads, so what waits for it goes on here. */
export function removeSheet(sheet: Element): void {
  sheet.remove()
  const before = replaced.get(sheet)
  if (before) outdated.delete(before)
  loads.get(sheet)?.end()
}

/** A link to `url`, not in the document yet; a failed load is logged. */
export function createSheet(url: string): HTMLLinkElement {
  const link = document.createElement("link")
  link.rel = "stylesheet"
  link.href = url
  let end = () => {}
  const done = new Promise<void>((resolve) => {
    end = () => {
      loads.delete(link)
      resolve()
    }
  })
  link.addEventListener("load", end, { once: true })
  link.addEventListener(
    "error",
    () => {
      logClient("error", `[hamur] The stylesheet ${url} did not load.`)
      end()
    },
    { once: true },
  )
  loads.set(link, { done, end })
  return link
}

const follows = (sheet: Element, other: Element): boolean =>
  (other.compareDocumentPosition(sheet) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

/**
 * The link to `style`, one of `order`, a page's stylesheets in cascade order, at its place among those of them the document has: the one that
 * stands there, else a link `make` gives. One of another page may stand elsewhere, and moving it would load it again and leave the page
 * on screen without it, so it stays until `isOutdated` takes it out.
 */
export function placeSheet(
  order: readonly PlacedStyle[],
  style: PlacedStyle,
  make: (url: string) => HTMLLinkElement,
): Element {
  const at = order.indexOf(style)
  const nearest = (step: 1 | -1) => {
    for (let index = at + step; index >= 0 && index < order.length; index += step) {
      const element = stylesheet(order[index]!.sheet)
      if (element) return { element, zone: order[index]!.zone }
    }
    return undefined
  }
  const before = nearest(-1)
  const after = nearest(1)
  const existing = stylesheet(style.sheet)
  if (existing && (!before || follows(existing, before.element)) && (!after || follows(after.element, existing)))
    return existing
  const link = make(style.sheet)
  const pages = Array.from(document.querySelectorAll("[data-hamur-css], [data-hamur-component]"))
  const next =
    after?.zone === style.zone || style.zone === 0
      ? after?.element
      : style.zone === 1
        ? (pages.find((sheet) => sheet.hasAttribute("data-hamur-component")) ?? after?.element)
        : undefined
  const last = pages.at(-1)
  if (before?.zone === style.zone) before.element.after(link)
  else if (next) next.before(link)
  else if (last) last.after(link)
  else document.head.append(link)
  if (existing) {
    replaced.set(link, existing)
    outdated.add(existing)
  }
  return link
}
