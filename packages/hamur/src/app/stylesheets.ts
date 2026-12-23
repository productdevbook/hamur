import { logClient } from "./client-log.ts"

/** A stylesheet of the document: a link, or a text written in place with `build.inlineStyles`. */
export const STYLESHEETS = 'link[rel="stylesheet"], style[data-hamur-href]'

export const sheetURL = (sheet: Element): string =>
  sheet.getAttribute("href") ?? sheet.getAttribute("data-hamur-href") ?? ""

export const stylesheet = (url: string): Element | undefined =>
  Array.from(document.querySelectorAll(STYLESHEETS)).find((sheet) => sheetURL(sheet) === url)

const loads = /* @__PURE__ */ new WeakMap<Element, Promise<void>>()

/** Settles once the link `createSheet` made loaded or failed; `undefined` for a stylesheet the document came with. */
export const sheetLoad = (sheet: Element): Promise<void> | undefined => loads.get(sheet)

/** A link to `url`, not in the document yet; a failed load is logged. */
export function createSheet(url: string): HTMLLinkElement {
  const link = document.createElement("link")
  link.rel = "stylesheet"
  link.href = url
  loads.set(
    link,
    new Promise((resolve) => {
      link.addEventListener("load", () => resolve(), { once: true })
      link.addEventListener(
        "error",
        () => {
          logClient("error", `[hamur] The stylesheet ${url} did not load.`)
          resolve()
        },
        { once: true },
      )
    }),
  )
  return link
}
