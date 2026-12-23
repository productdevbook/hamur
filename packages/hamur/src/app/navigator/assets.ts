import { cspNonce, setAssetAttributes } from "../../shared/csp.ts"
import type { TrailingSlash } from "../../shared/url.ts"
import { siteConfigOf } from "../app.ts"
import { setFilesHead, setRouteHeads } from "../route-heads.ts"
import { createSheet, sheetLoad, sheetURL, stylesheet } from "../stylesheets.ts"
import type { HamurError } from "../error.ts"
import { syncSiteHead } from "../head-defaults.ts"
import type { Head, HeadEntry, HeadInput } from "../head.ts"
import { setHeadNoindex } from "../head-noindex.ts"
import type { NavigatorOptions } from "./index.ts"
import type { LazyRoute } from "../routes.ts"

const ROUTE_SHEETS = "link[data-hamur-css], style[data-hamur-css]"
/** The stylesheets of document components stay for the document's life, in front of every page's. */
const PLACED_SHEETS = `${ROUTE_SHEETS}, [data-hamur-component]`
const ofComponent = (sheet: Element) => sheet.getAttribute("data-hamur-component") !== null

/** What the stylesheets and the head of a navigation read of `createNavigator`'s closure. */
export interface AssetsContext {
  readonly app: NavigatorOptions["app"]
  readonly baseURL: string
  readonly trailingSlash: TrailingSlash
  readonly cssURL: NavigatorOptions["cssURL"]
  readonly lazyCSS?: NavigatorOptions["lazyCSS"]
  readonly subresource: NavigatorOptions["subresource"]
  appPathname(url: URL): string
  appRule(path: string): { noindex?: true }
}

export function createAssets(context: AssetsContext) {
  const { app, baseURL, trailingSlash, cssURL, lazyCSS, subresource, appPathname, appRule } = context

  let errorTitle: HeadEntry | undefined
  // Read on the first navigation, before it adds a link: the stylesheets of the page the document was loaded with.
  let shownCss: Set<string> | undefined
  const shown = () => (shownCss ??= new Set(Array.from(document.querySelectorAll(ROUTE_SHEETS), sheetURL)))
  let wantedCss: { id: number; urls: Set<string> } | undefined

  /** Each CSS key `cssURL` answered, with its URL; a rejection is not kept, so the next navigation asks again. */
  const knownCss = new Map<string, string | undefined>()

  function cssKeys(chain: LazyRoute[], layout: string | undefined, slots: string[]): string[] {
    return [
      "root",
      ...(layout === undefined ? [] : [`layout/${layout}`]),
      ...[...chain.map((record) => record.name), ...slots].flatMap((name) => [
        `route/${name}`,
        `error/${name}`,
        `not-found/${name}`,
        `template/${name}`,
        `pending/${name}`,
      ]),
    ]
  }

  const cssList = (urls: Array<string | undefined>): string[] => [
    ...new Set(urls.filter((url): url is string => url !== undefined)),
  ]

  /** For a list `pageCss` made: its CSS keys, and which of it are of chunks loaded with `import()`. */
  const listed = new WeakMap<string[], { keys: string[]; lazy: Set<string> }>()

  /** `own` with the stylesheets of the chunks this document imported that the page can reach, which stand behind its own. */
  function pageCss(keys: string[], own: string[]): string[] {
    const lazy = lazyCSS?.(keys, own) ?? []
    const urls = [...own, ...lazy]
    listed.set(urls, { keys, lazy: new Set(lazy) })
    return urls
  }

  /** The CSS URLs of the root, the layout and each route of `chain`, each once. */
  async function targetCss(chain: LazyRoute[], layout: string | undefined, slots: string[] = []): Promise<string[]> {
    if (!cssURL) return []
    const keys = cssKeys(chain, layout, slots)
    const urls = await Promise.all(
      keys.map((key) =>
        knownCss.has(key) ? knownCss.get(key) : cssURL(key).then((url) => (knownCss.set(key, url), url)),
      ),
    )
    return pageCss(keys, cssList(urls))
  }

  /** `targetCss` known now without awaiting, or `undefined` while a key is not answered yet. */
  function heldCss(chain: LazyRoute[], layout: string | undefined): string[] | undefined {
    if (!cssURL) return []
    const keys = cssKeys(chain, layout, [])
    return keys.every((key) => knownCss.has(key))
      ? pageCss(keys, cssList(keys.map((key) => knownCss.get(key))))
      : undefined
  }

  /** Whether `url` is the stylesheet of the root or of `layout`, the target's, whose place is in front of the document components'. */
  const aroundPage = (url: string, layout: string | undefined): boolean =>
    knownCss.get("root") === url || (layout !== undefined && knownCss.get(`layout/${layout}`) === url)

  /** Links each URL of `urls`, those of a page in `layout`, the document lacks, in cascade order, and resolves with the added links once every one loaded or failed. */
  async function addStyles(id: number, urls: string[], layout?: string): Promise<Element[]> {
    if (!cssURL) return []
    shown()
    wantedCss = { id, urls: new Set([...(wantedCss?.id === id ? wantedCss.urls : []), ...urls]) }
    const added: Element[] = []
    const waits: Promise<void>[] = []
    let nonce: string | undefined
    urls.forEach((url, at) => {
      const existing = stylesheet(url)
      if (existing) {
        const wait = sheetLoad(existing)
        if (wait) waits.push(wait)
        return
      }
      const link = createSheet(url)
      link.setAttribute("data-hamur-css", "")
      nonce ??= cspNonce()
      setAssetAttributes(link, { ...subresource?.(url), ...(nonce ? { nonce } : {}) })
      waits.push(sheetLoad(link)!)
      const next = urls
        .slice(at + 1)
        .map(stylesheet)
        .find((element) => element !== undefined)
      const placed = Array.from(document.querySelectorAll(PLACED_SHEETS))
      const around = placed.findLastIndex((sheet) => aroundPage(sheetURL(sheet), layout))
      const component = aroundPage(url, layout)
        ? placed.find((sheet, index) => index > around && ofComponent(sheet))
        : undefined
      const last = placed.at(-1)
      if (component && !(next && placed.indexOf(next) >= 0 && placed.indexOf(next) < placed.indexOf(component)))
        component.before(link)
      else if (next) next.before(link)
      else if (last) last.after(link)
      else document.head.append(link)
      added.push(link)
    })
    await Promise.all(waits)
    return added
  }

  const keptForNewer = (id: number, url: string) =>
    wantedCss !== undefined && wantedCss.id !== id && wantedCss.urls.has(url)

  /** A stopped navigation removes the links it added that the page on screen does not list. */
  function dropStyles(id: number, added: Element[]): void {
    for (const link of added) {
      // An `import()` of the page on screen may have taken it over.
      if (ofComponent(link) || link.getAttribute("data-hamur-lazy") !== null) continue
      const url = sheetURL(link)
      if (!shown().has(url) && !keptForNewer(id, url)) link.remove()
    }
  }

  /** After `update`, the page has the stylesheets a direct load of it has, and those of the chunks imported since `urls` was made. */
  function settleStyles(id: number, target: string[]): void {
    if (!cssURL) return
    const { keys, lazy } = listed.get(target) ?? {}
    const urls = keys
      ? pageCss(
          keys,
          target.filter((url) => !lazy!.has(url)),
        )
      : target
    if (urls.some((url) => !target.includes(url) && !stylesheet(url))) void addStyles(id, urls)
    const kept = (shownCss = new Set(urls))
    for (const link of document.querySelectorAll(ROUTE_SHEETS)) {
      if (ofComponent(link)) continue
      const url = sheetURL(link)
      if (!kept.has(url) && !keptForNewer(id, url)) link.remove()
    }
  }

  /** The `heads` of the route at `url` and the site defaults; true when the document needs `apply()`. */
  function syncHead(url: URL, heads: HeadInput[], error = false, files?: HeadInput): boolean {
    const routed = setRouteHeads(app.head as Partial<Head> | undefined, heads)
    const filed = setFilesHead(app.head as Partial<Head> | undefined, files)
    const site =
      !!app.head &&
      !!app.config &&
      syncSiteHead(app.head as Partial<Head>, siteConfigOf(app), {
        baseURL,
        trailingSlash,
        pathname: url.pathname,
        search: url.search,
        error,
      })
    const noindexed = setHeadNoindex(appRule(appPathname(url)).noindex === true)
    return routed || filed || site || noindexed
  }

  /** The title the server gives an error page, at the bottom of the stack so the app's head and the error page's own `useHead` win. */
  function pushErrorTitle(error: HamurError): void {
    errorTitle?.dispose()
    errorTitle = (app.head as Partial<Head> | undefined)?.push?.(
      { title: `${error.status} ${error.message}` },
      { layer: "base" },
    )
  }

  function dropErrorTitle(): void {
    if (!errorTitle) return
    errorTitle.dispose()
    errorTitle = undefined
    ;(app.head as Partial<Head> | undefined)?.apply?.()
  }

  return {
    targetCss,
    heldCss,
    stylesheet,
    addStyles,
    dropStyles,
    settleStyles,
    syncHead,
    pushErrorTitle,
    dropErrorTitle,
  }
}
