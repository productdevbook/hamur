import {
  DiagnosticError,
  createRouteRules,
  diagnostic,
  runtimeName,
  useLogger,
  type HamurContext,
  type PrerenderPage,
  type PrerenderRun,
  type PrerenderedPage,
} from "hamur/kit"
import { formatLinkFindings, slashForm, type LinkFinding } from "hamur/server/internal"
import type { LinkRuleId } from "../types.ts"
import { probeAll } from "./external.ts"
import { LINK_RULES, type ResolvedLinkChecker } from "./options.ts"
import { writeReports } from "./report.ts"
import { scanPage } from "./scan.ts"
import { imageServices, platformAddress } from "./services.ts"
import { HAMUR_E6407 } from "../diagnostics/HAMUR_E6407.ts"
import { HAMUR_W6410 } from "../diagnostics/HAMUR_W6410.ts"

const ORIGIN = "http://localhost"
const REDIRECTS = new Set([301, 302, 303, 307, 308])
const IMAGE_FILE = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i
const SCRIPT = /^[\s\u0000-\u001f]*javascript:/i

interface Pending {
  at: number
  shown: string
  target: string
  fragment?: string
}

interface PendingAsset {
  at: number
  /** The element and its attribute, as the message names them. */
  what: string
  shown: string
  target: string
  /** Whether the URL has a query, which the crawl leaves out when it asks a path. */
  query: boolean
}

interface Seen {
  path: string
  status: number
  location?: string
  ids?: Set<string>
  pending: Pending[]
  assets: PendingAsset[]
}

const trimSlash = (path: string) => path.replace(/(.)\/+$/, "$1")
const keyOf = (path: string) => trimSlash(path)

function stripBase(pathname: string, baseURL: string): string | undefined {
  const base = baseURL.replace(/\/+$/, "")
  if (base === "") return pathname
  if (pathname === base) return "/"
  return pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : undefined
}

const decodeFragment = (hash: string): string | undefined => {
  let value = hash.slice(1)
  try {
    value = decodeURIComponent(value)
  } catch {}
  return value === "" || value === "top" || value.startsWith(":~:") ? undefined : value
}

/** Collects the pages through `prerender:page`, runs the rules that need other pages in `prerender:done`. */
export function createLinkChecker(hamur: HamurContext, options: ResolvedLinkChecker) {
  const log = useLogger("seo")
  const { baseURL, trailingSlash, caseSensitive } = hamur.options.app
  const buildAssets = `/${hamur.options.app.buildAssetsDir.replace(/^\/+|\/+$/g, "")}/`
  const cdn = hamur.options.app.cdnURL ? new URL(hamur.options.app.cdnURL) : undefined
  const cdnAssets = cdn && `${cdn.pathname.replace(/\/+$/, "")}${buildAssets}`
  const unanswered =
    runtimeName(hamur.options.preset) === "static"
      ? "is no file of the build"
      : "is no file of the build and no server route"
  const excluded = options.exclude.length
    ? createRouteRules(Object.fromEntries(options.exclude.map((pattern) => [pattern, {}])), caseSensitive)
    : undefined
  const routeRules = createRouteRules(hamur.routeRules, caseSensitive)
  let pages = new Map<string, Seen>()
  let findings: Array<LinkFinding & { at: number }> = []
  let externals = new Map<string, Array<{ page: string; what: string }>>()
  let scanned = 0

  const levelOf = (rule: LinkRuleId) => options.rules[rule] ?? LINK_RULES[rule]
  const add = (page: string, rule: LinkRuleId, link: string, message: string, at = Number.MAX_SAFE_INTEGER) => {
    const level = levelOf(rule)
    if (level === false) return
    if (!findings.some((found) => found.page === page && found.rule === rule && found.message === message))
      findings.push({ page, rule, level, link, message, at })
  }
  const siteOrigin = (): string | undefined => {
    try {
      const url = hamur.options.site.url ?? process.env.HAMUR_SITE_URL
      return url === undefined ? undefined : new URL(url).origin
    } catch {
      return undefined
    }
  }

  /** What a URL below `app.cdnURL` is: a file of the build, or another file of the CDN. */
  const onCdn = (url: URL, site: string | undefined): "build" | "other" | undefined => {
    if (cdn === undefined || (url.origin !== cdn.origin && !(url.origin === ORIGIN && cdn.origin === site)))
      return undefined
    if (url.pathname.startsWith(cdnAssets!)) return "build"
    const holdsApp = cdn.origin === site && `${baseURL.replace(/\/+$/, "")}/`.startsWith(cdn.pathname)
    return !holdsApp && url.pathname.startsWith(cdn.pathname) ? "other" : undefined
  }

  const addExternal = (url: URL, page: string, what: string) => {
    if (!options.external) return
    const key = `${url.origin}${url.pathname}${url.search}`
    const uses = externals.get(key)
    if (uses) uses.push({ page, what })
    else externals.set(key, [{ page, what }])
  }

  function scanLinks(page: PrerenderPage, html: string): Seen {
    const scan = scanPage(html)
    scanned++
    const seen: Seen = { path: page.path, status: page.status, ids: scan.ids, pending: [], assets: [] }
    const from = `${ORIGIN}${baseURL.replace(/\/+$/, "")}${page.path}`
    const site = siteOrigin()
    const onSite = (url: URL) => url.origin === ORIGIN || url.origin === site
    const services = imageServices(hamur, onSite, ORIGIN)
    const answeredElsewhere = (url: URL) =>
      platformAddress(url) !== undefined || services.below.some((prefix) => url.pathname.startsWith(prefix))
    const addAsset = (url: URL, what: string, image: boolean, at: number): void => {
      if (url.protocol !== "http:" && url.protocol !== "https:") return
      const cdnFile = onCdn(url, site)
      if (cdnFile === "build") return
      if (cdnFile === "other")
        return addExternal(new URL(`${cdn!.origin}${url.pathname}${url.search}`), page.path, what)
      if (!onSite(url)) return addExternal(url, page.path, what)
      const appPath = stripBase(url.pathname, baseURL)
      if (appPath !== undefined && excluded?.match(appPath).matches.length) return
      if (answeredElsewhere(url)) {
        const source = platformAddress(url)?.source
        if (source !== undefined && URL.canParse(source, ORIGIN)) addAsset(new URL(source, ORIGIN), what, image, at)
        return
      }
      if (appPath === undefined || appPath.startsWith(buildAssets) || appPath.startsWith("/_hamur/")) return
      if (services.anywhere && (image || IMAGE_FILE.test(appPath))) return
      seen.assets.push({ at, what, shown: url.pathname, target: appPath, query: url.search !== "" })
    }
    for (const [at, { href: raw, named }] of scan.links.entries()) {
      const href = raw.trim()
      if (raw !== href || /\s/.test(href.split(/[?#]/)[0]!))
        add(page.path, "whitespace", raw, `link href ${JSON.stringify(raw)} holds white space`, at)
      if (SCRIPT.test(raw)) {
        add(page.path, "javascript-href", href, `link href ${JSON.stringify(href)} runs script; use a button`, at)
        if (!named) add(page.path, "empty-text", href, `link to ${href} has no text, aria-label or image alt`, at)
        continue
      }
      let url: URL
      try {
        url = new URL(href, from)
      } catch {
        continue
      }
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        if (!named) add(page.path, "empty-text", href, `link to ${href} has no text, aria-label or image alt`, at)
        continue
      }
      const absolute = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)
      const absoluteOnSite = absolute && site !== undefined && url.origin === site
      const cdnFile = onSite(url) ? onCdn(url, site) : undefined
      if (cdnFile !== undefined || (onSite(url) && answeredElsewhere(url))) {
        if (!named) add(page.path, "empty-text", href, `link to ${href} has no text, aria-label or image alt`, at)
        if (cdnFile === "other") addExternal(new URL(`${cdn!.origin}${url.pathname}${url.search}`), page.path, "link")
        continue
      }
      if (url.origin !== ORIGIN && !absoluteOnSite) {
        if (!named) add(page.path, "empty-text", href, `link to ${href} has no text, aria-label or image alt`, at)
        addExternal(url, page.path, "link")
        continue
      }
      const appPath = stripBase(url.pathname, baseURL)
      if (appPath === undefined || appPath.startsWith(buildAssets)) continue
      if (excluded?.match(appPath).matches.length) continue
      const own = /^[#?]/.test(href)
      const shown = own ? href : url.pathname
      if (!named) add(page.path, "empty-text", shown, `link to ${shown} has no text, aria-label or image alt`, at)
      if (absoluteOnSite)
        add(page.path, "absolute-site-url", href, `link to ${href} is absolute on site.url; write ${url.pathname}`, at)
      if (!own) {
        if (url.pathname.includes("//"))
          add(page.path, "double-slash", shown, `link to ${shown} has a double slash in its path`, at)
        if (/[A-Z]/.test(url.pathname.replace(/%[\da-f]{2}/gi, "")))
          add(page.path, "uppercase", shown, `link to ${shown} has upper-case letters in its path`, at)
        const ends = appPath.length > 1 && appPath.endsWith("/")
        if (trailingSlash === "always" ? !ends && slashForm(appPath, "/") !== undefined : ends) {
          const fixed = trailingSlash === "always" ? `${url.pathname}/` : url.pathname.replace(/\/+$/, "")
          add(
            page.path,
            "trailing-slash",
            shown,
            `link to ${shown} does not follow app.trailingSlash ${JSON.stringify(trailingSlash)}; write ${fixed}`,
            at,
          )
        }
      }
      const fragment = decodeFragment(url.hash)
      seen.pending.push({
        at,
        shown: own ? url.hash || href : `${url.pathname}${url.hash}`,
        target: appPath,
        ...(fragment === undefined ? {} : { fragment }),
      })
    }
    for (const [index, { element, attribute, url: raw }] of scan.assets.entries()) {
      if (!URL.canParse(raw, from)) continue
      const image = element === "img" || attribute.endsWith("srcset")
      addAsset(new URL(raw, from), `${element} ${attribute}`, image, scan.links.length + index)
    }
    return seen
  }

  function page(current: PrerenderPage): void {
    const html = (current.headers.get("content-type") ?? "").startsWith("text/html") && typeof current.body === "string"
    const ok = current.status >= 200 && current.status <= 299
    const seen =
      html && ok
        ? scanLinks(current, current.body as string)
        : { path: current.path, status: current.status, pending: [], assets: [] }
    const location = current.headers.get("location")
    pages.set(keyOf(current.path), { ...seen, ...(location ? { location } : {}) })
  }

  async function done(_pages: PrerenderedPage[], run: PrerenderRun): Promise<void> {
    if (run.checkNext) {
      reset()
      return
    }
    run.linksReported = true
    const failed = new Map(run.failed.map((answer) => [keyOf(answer.path), answer]))
    const once = (look: (path: string) => Promise<boolean>) => {
      const known = new Map<string, boolean>()
      return async (path: string) => {
        if (!known.has(path)) known.set(path, await look(path))
        return known.get(path)!
      }
    }
    const exists = once((path) => run.exists(path))
    const answers = once((path) => run.exists(path, { pages: false }))
    for (const seen of [...pages.values()].sort((a, b) => (a.path < b.path ? -1 : 1))) {
      for (const { at, shown, target, fragment } of seen.pending) {
        const key = keyOf(target)
        const there = pages.get(key)
        const path = target
        const answer = failed.get(key)
        if (answer) add(seen.path, "broken", shown, `link to ${path} answers ${answer.status}`, at)
        else if (!there && !(await exists(key))) add(seen.path, "broken", shown, `link to ${path} matches no route`, at)
        const redirect = REDIRECTS.has(there?.status ?? 0) ? there?.location : there ? undefined : ruleRedirect(key)
        if (redirect)
          add(seen.path, "redirect", shown, `link to ${path} redirects to ${redirect}; link to ${redirect}`, at)
        if (fragment !== undefined && there?.ids && !there.ids.has(fragment))
          add(
            seen.path,
            "missing-anchor",
            shown,
            `link to ${shown}: ${path} has no element with id ${JSON.stringify(fragment)}`,
            at,
          )
      }
      if (levelOf("broken-asset") === false) continue
      for (const { at, what, shown, target, query } of seen.assets) {
        const answer = query ? undefined : failed.get(keyOf(target))
        if (answer) add(seen.path, "broken-asset", shown, `${what} ${shown} answers ${answer.status}`, at)
        else if (!(await answers(target))) add(seen.path, "broken-asset", shown, `${what} ${shown} ${unanswered}`, at)
      }
    }
    if (externals.size) {
      const bad = await probeAll(externals.keys())
      for (const [url, problem] of bad)
        for (const { page, what } of externals.get(url)!)
          add(page, "external-broken", url, `external ${what} ${url} ${problem}`)
    }
    const ordered = findings
      .toSorted((a, b) => (a.page < b.page ? -1 : a.page > b.page ? 1 : a.at - b.at))
      .map(({ at: _, ...finding }) => finding)
    const errors = ordered.filter((finding) => finding.level === "error").length
    const count = scanned
    reset()
    if (ordered.length) {
      const [head = "", ...rest] = formatLinkFindings(ordered).split("\n")
      log.warn(diagnostic(HAMUR_W6410, { summary: head.slice("link checker: ".length), report: rest.join("\n") }))
    } else if (run.checkOnly) log.info(`link checker: no findings on ${count} page${count === 1 ? "" : "s"}`)
    await writeReports(hamur.options.buildDir, options.report, count, ordered)
    if (options.failOnError && errors)
      throw new DiagnosticError(HAMUR_E6407, { errors, plural: errors === 1 ? "" : "s" })
  }

  function ruleRedirect(path: string): string | undefined {
    const { redirect } = routeRules.match(path).rule
    if (redirect === undefined) return undefined
    return typeof redirect === "string" ? redirect : redirect.to
  }

  function reset(): void {
    pages = new Map()
    findings = []
    externals = new Map()
    scanned = 0
  }

  return { page, done }
}
