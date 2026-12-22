/// <reference path="../env.d.ts" />
import { defineMiddleware, getCookie, useSiteConfig, type HamurEvent } from "hamur/server"
import { signatureOf } from "hamur/server/internal"
import type { LocaleInfo, ResolvedI18nOptions } from "../types.ts"
import { createMatcher, type Matcher } from "./match.ts"
import { negotiate } from "./negotiate.ts"

export interface RootRedirectConfig {
  locales: LocaleInfo[]
  defaultLocale: string
  strategy: ResolvedI18nOptions["strategy"]
  redirectToDefaultLocale?: boolean
  cookie: string | false
  /** `app.baseURL`, with its trailing `/`. */
  baseURL: string
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c")

/** The same order as `pickLocale` (negotiate.ts), over `navigator.languages`, inlined in the locale root page; it reads the query itself, so its CSP hash is the same for every request. */
const PICK_SCRIPT = `(function(c){var s=function(t){try{return new Intl.Locale(t).language}catch(e){return""}};var l=c.locales,p=null,i,j,k;if(c.cookie){var a=document.cookie.split(";");for(i=0;i<a.length;i++){var e=a[i].indexOf("=");if(e>0&&a[i].slice(0,e).trim()===c.cookie){var v=a[i].slice(e+1).trim();try{v=decodeURIComponent(v)}catch(x){}for(j=0;j<l.length;j++)if(l[j].code===v)p=l[j].code;break}}}var n=navigator.languages||[navigator.language];for(i=0;!p&&i<n.length;i++){var r=String(n[i]).toLowerCase();for(j=0;j<l.length;j++)if(l[j].language.toLowerCase()===r||l[j].code===r){p=l[j].code;break}if(!p){k=s(r);for(j=0;k&&j<l.length;j++)if(s(l[j].language)===k){p=l[j].code;break}}}location.replace(c.base+(p||c.fallback)+location.search)})`

/** The locale root page: the 200 answer of `/` under `prefix` when no locale was found. */
/** `origin` is `site.url`; a caller that already holds it passes it. */
export function localeRootPage(
  event: HamurEvent,
  config: RootRedirectConfig,
  origin: string | undefined = useSiteConfig(event).url,
): string {
  const { baseURL, locales } = config
  const fallback = locales.find((locale) => locale.code === config.defaultLocale)!
  const target = `${baseURL}${fallback.code}`
  const nonce = typeof event.context.nonce === "string" ? ` nonce="${escapeHtml(event.context.nonce)}"` : ""
  const data = {
    locales: locales.map(({ code, language }) => ({ code, language })),
    cookie: config.cookie,
    base: baseURL,
    fallback: fallback.code,
  }
  return [
    "<!DOCTYPE html>",
    `<html lang="${escapeHtml(fallback.language)}">`,
    "<head>",
    '<meta charset="utf-8">',
    `<meta http-equiv="refresh" content="0; url=${escapeHtml(target + event.url.search)}">`,
    ...(origin ? [`<link rel="canonical" href="${escapeHtml(origin + target)}">`] : []),
    `<script${nonce}>${PICK_SCRIPT}(${scriptJson(data)})</script>`,
    "</head>",
    "<body>",
    "<ul>",
    ...locales.map(
      (locale) =>
        `<li><a href="${escapeHtml(baseURL + locale.code)}" hreflang="${escapeHtml(locale.language)}" lang="${escapeHtml(locale.language)}">${escapeHtml(locale.name)}</a></li>`,
    ),
    "</ul>",
    "</body>",
    "</html>",
    "",
  ].join("\n")
}

function targetOf(event: HamurEvent, config: RootRedirectConfig): LocaleInfo | undefined {
  const fromCookie = config.cookie ? getCookie(event, config.cookie) : undefined
  return (
    config.locales.find((locale) => locale.code === fromCookie) ??
    negotiate(event.request.headers.get("accept-language"), config.locales)
  )
}

function privateAnswer(event: HamurEvent): Headers {
  const headers = event.response.headers
  headers.append("vary", "Cookie, Accept-Language")
  headers.set("cache-control", "private, no-store")
  return headers
}

/** The answer of `GET /`, or `undefined` to let the page `/` render. */
export function rootRedirect(event: HamurEvent, config: RootRedirectConfig, origin?: string): Response | undefined {
  if (config.strategy === "no_prefix") return undefined
  const headers = privateAnswer(event)
  const target = targetOf(event, config)
  const redirect = (code: string) => {
    const answer = new Headers(headers)
    answer.set("location", `${config.baseURL}${code}${event.url.search}`)
    return new Response(null, { status: 302, headers: answer })
  }
  if (config.strategy === "prefix_except_default" || config.strategy === "prefix_and_default")
    return target && target.code !== config.defaultLocale ? redirect(target.code) : undefined
  if (target) return redirect(target.code)
  if (config.redirectToDefaultLocale) return redirect(config.defaultLocale)
  const answer = new Headers(headers)
  answer.set("content-type", "text/html; charset=utf-8")
  return new Response(event.method === "HEAD" ? null : localeRootPage(event, config, origin), {
    status: 200,
    headers: answer,
  })
}

export interface AllRedirectConfig extends RootRedirectConfig {
  copies: string[]
  matcher: Matcher
  /** Base route name → the codes whose copy is `false`; `"all"` does not send a visitor to one. */
  missing?: Record<string, string[]>
}

const UNTOUCHED = /^\/(?:api|_hamur)(?:\/|$)/
const FILE = /\.[A-Za-z0-9]+$/

const namesHtml = (accept: string | null): boolean =>
  (accept ?? "").split(",").some((entry) => entry.split(";")[0]!.trim().toLowerCase() === "text/html")

/**
 * The answer of `detect.redirect: "all"` for a `GET` or `HEAD` of any path: `/` as `rootRedirect`, an unprefixed
 * page path (under `prefix`, any path a locale's copy answers) as a `302` to the target locale's copy, else `undefined`.
 */
export function allRedirect(event: HamurEvent, config: AllRedirectConfig, origin?: string): Response | undefined {
  if (config.strategy === "no_prefix") return undefined
  const base = config.baseURL.replace(/\/$/, "")
  let path = event.url.pathname
  if (base) {
    if (path !== base && !path.startsWith(base + "/")) return undefined
    path = path.slice(base.length) || "/"
  }
  if (path === "/") return rootRedirect(event, config, origin)
  if (!namesHtml(event.request.headers.get("accept")) || UNTOUCHED.test(path) || FILE.test(path)) return undefined
  if (config.copies.includes(path.split("/")[1]!)) return undefined
  const prefix = config.strategy === "prefix"
  const ordered = [
    config.defaultLocale,
    ...config.locales.map((locale) => locale.code).filter((code) => code !== config.defaultLocale),
  ]
  const match = prefix
    ? ordered.map((code) => config.matcher.matchPath("/" + code + path)).find((found) => found !== undefined)
    : config.matcher.matchPath(path)
  if (!match || (!prefix && match.code !== config.defaultLocale)) return undefined
  const headers = privateAnswer(event)
  const target = targetOf(event, config)
  const code = target?.code ?? (prefix ? config.defaultLocale : undefined)
  if (code === undefined || (!prefix && code === config.defaultLocale)) return undefined
  let copy: string
  try {
    copy = config.matcher.buildPath(match.name, code, match.params)
  } catch {
    return undefined
  }
  if (config.missing?.[match.name]?.includes(code)) return undefined
  const answer = new Headers(headers)
  answer.set("location", base + copy + event.url.search)
  return new Response(null, { status: 302, headers: answer })
}

let config: Promise<RootRedirectConfig> | undefined
let allConfig: Promise<AllRedirectConfig> | undefined

async function loadConfig(): Promise<RootRedirectConfig> {
  const options = await import("#hamur/i18n/options")
  return {
    locales: options.locales,
    defaultLocale: options.defaultLocale,
    strategy: options.strategy,
    redirectToDefaultLocale: options.redirectToDefaultLocale,
    cookie: options.cookie,
    baseURL: options.baseURL,
  }
}

async function loadAllConfig(): Promise<AllRedirectConfig> {
  const [base, table] = await Promise.all([loadConfig(), import("#hamur/i18n/routes")])
  return {
    ...base,
    copies: table.copies,
    matcher: createMatcher({ copies: table.copies, routes: table.routes, aliases: table.aliases }),
    missing: table.missing,
  }
}

/**
 * The door's answer for a `GET` or `HEAD`: `allRedirect` over a config that holds the route matcher, else `rootRedirect`. A URL
 * `signURL` made is not redirected, since its signature covers the path; under `prefix`, where no page answers there, it is.
 */
export function redirectAnswer(
  event: HamurEvent,
  config: RootRedirectConfig | AllRedirectConfig,
  origin?: string,
): Response | undefined {
  if (event.request.method !== "GET" && event.request.method !== "HEAD") return undefined
  if (config.strategy !== "prefix" && signatureOf(event.url)) return undefined
  return "matcher" in config ? allRedirect(event, config, origin) : rootRedirect(event, config, origin)
}

export const rootStep = defineMiddleware(async ({ event }) => redirectAnswer(event, await (config ??= loadConfig())))

export const allStep = defineMiddleware(async ({ event }) =>
  redirectAnswer(event, await (allConfig ??= loadAllConfig())),
)
