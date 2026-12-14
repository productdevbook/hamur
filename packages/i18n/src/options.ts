import type { HamurLocale, I18nOptions, LocaleInfo, LocaleInput, ResolvedI18nOptions } from "./types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5806 } from "./diagnostics/HAMUR_E5806.ts"

export const CODE = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/
const COOKIE_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/
const STRATEGIES = new Set(["prefix_except_default", "prefix", "prefix_and_default", "no_prefix"])

/** `i18n.catalog` naming no file. */
export const catalogMissing = (catalog: unknown): string =>
  "i18n.catalog " + JSON.stringify(catalog) + " does not exist"

export const BASE_URL_REMOVED = "i18n.baseUrl was removed: set site.url (HAMUR_SITE_URL at run time)"

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E5806, { text: message })
}

function resolveLocale(entry: string | LocaleInput, index: number): LocaleInfo {
  const input = typeof entry === "string" ? { code: entry } : entry
  const { code } = input
  if (typeof code !== "string" || !CODE.test(code)) {
    fail(
      `i18n.locales[${index}].code ${JSON.stringify(code)} must be lower-case letters, digits and "-" (like "fr" or "pt-br")`,
    )
  }
  const language = input.language ?? code
  try {
    Intl.getCanonicalLocales(language)
  } catch {
    fail(`i18n.locales[${index}].language ${JSON.stringify(language)} is not a BCP 47 language tag`)
  }
  const dir =
    input.dir ??
    ((new Intl.Locale(language) as Intl.Locale & { getTextInfo(): { direction?: string } }).getTextInfo().direction ===
    "rtl"
      ? "rtl"
      : "ltr")
  const name = input.name ?? new Intl.DisplayNames([language], { type: "language" }).of(language) ?? language
  return { code: code as HamurLocale, language, dir, name }
}

function originOf(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return undefined
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash || /[?#]/.test(value))
    return undefined
  return url.origin
}

function originExample(value: unknown): string {
  const host =
    typeof value === "string"
      ? value
          .replace(/^[A-Za-z][A-Za-z0-9+.-]*:\/*/, "")
          .replace(/^[^@/?#]*@/, "")
          .split(/[/?#]/)[0]
      : ""
  try {
    if (host) return new URL("https://" + host).origin
  } catch {
    return "https://example.com"
  }
  return "https://example.com"
}

/** Locale code → origin when every locale sets `domain`, `undefined` when none does. */
function resolveDomains(
  entries: (string | LocaleInput)[],
  locales: LocaleInfo[],
  strategySet: boolean,
): Record<string, string> | undefined {
  const given = entries.map((entry) => (typeof entry === "string" ? undefined : entry.domain))
  if (given.every((domain) => domain === undefined)) return undefined
  const domains: Record<string, string> = {}
  const byHost = new Map<string, string>()
  given.forEach((domain, index) => {
    if (domain === undefined) return
    const origin = originOf(domain)
    if (!origin)
      fail(
        `i18n.locales[${index}].domain ${JSON.stringify(domain)} must be an origin such as ${JSON.stringify(originExample(domain))}`,
      )
    const { code } = locales[index]!
    const host = new URL(origin).host
    const other = byHost.get(host)
    if (other !== undefined)
      fail(
        `i18n.locales: ${JSON.stringify(other)} and ${JSON.stringify(code)} share the domain ${JSON.stringify(domains[other])}`,
      )
    byHost.set(host, code)
    domains[code] = origin
  })
  const missing = given.indexOf(undefined)
  if (missing !== -1) fail(`i18n.locales[${missing}] has no domain; set domain on every locale or none`)
  if (strategySet)
    fail("i18n.strategy cannot be set with locales[].domain; each domain serves one locale without a prefix")
  return domains
}

/** The options with their defaults, or the build error of the first value that is wrong. */
export function resolveOptions(input: Partial<I18nOptions> | undefined): ResolvedI18nOptions {
  const options = input ?? {}
  if (!Array.isArray(options.locales) || options.locales.length === 0)
    fail("i18n.locales must list at least one locale")
  const locales = options.locales.map(resolveLocale)
  const codes = new Set<string>()
  for (const { code } of locales) {
    if (codes.has(code)) fail(`i18n.locales: ${JSON.stringify(code)} is listed twice`)
    codes.add(code)
  }
  const defaultLocale = options.defaultLocale as string
  if (!codes.has(defaultLocale))
    fail(`i18n.defaultLocale ${JSON.stringify(defaultLocale)} is not in i18n.locales (${[...codes].join(", ")})`)
  const strategy = options.strategy ?? "prefix_except_default"
  if (!STRATEGIES.has(strategy))
    fail(
      `i18n.strategy ${JSON.stringify(strategy)} is not supported; use "prefix_except_default", "prefix", "prefix_and_default" or "no_prefix"`,
    )
  const redirectToDefaultLocale = options.redirectToDefaultLocale ?? false
  if (redirectToDefaultLocale && strategy !== "prefix") fail('i18n.redirectToDefaultLocale needs strategy "prefix"')
  if (strategy === "no_prefix" && Object.keys(options.pages ?? {}).length > 0)
    fail("i18n.pages needs a prefix strategy; no_prefix keeps one path per page")
  if (Object.hasOwn(options, "baseUrl")) fail(BASE_URL_REMOVED)
  const timeZone = options.timeZone ?? "UTC"
  try {
    new Intl.DateTimeFormat("en", { timeZone })
  } catch {
    fail(`i18n.timeZone ${JSON.stringify(timeZone)} is not a time zone this runtime knows`)
  }
  const cookie = options.detect?.cookie ?? "hamur_locale"
  if (cookie !== false && (typeof cookie !== "string" || !COOKIE_NAME.test(cookie)))
    fail(`i18n.detect.cookie ${JSON.stringify(cookie)} is not a valid cookie name`)
  const { redirect } = options.detect ?? {}
  if (redirect !== undefined && redirect !== "root" && redirect !== "all" && redirect !== false)
    fail(`i18n.detect.redirect ${JSON.stringify(redirect)} is not supported; use "root", "all" or false`)
  const fallback = options.fallback ?? "default"
  if (fallback !== "default" && fallback !== false) {
    if (typeof fallback !== "object" || fallback === null || Array.isArray(fallback))
      fail(`i18n.fallback must be "default", false or an object of locale chains (got ${JSON.stringify(fallback)})`)
    for (const [key, chain] of Object.entries(fallback)) {
      if (!codes.has(key)) fail(`i18n.fallback: ${JSON.stringify(key)} is not in i18n.locales`)
      if (!Array.isArray(chain)) fail(`i18n.fallback[${JSON.stringify(key)}] must be an array of locale codes`)
      for (const entry of chain) {
        if (!codes.has(entry))
          fail(`i18n.fallback[${JSON.stringify(key)}]: ${JSON.stringify(entry)} is not in i18n.locales`)
        if (entry === key) fail(`i18n.fallback[${JSON.stringify(key)}] lists ${JSON.stringify(key)} itself`)
      }
    }
  }
  for (const [name, paths] of Object.entries(options.pages ?? {})) {
    if (paths?.[defaultLocale] === false)
      fail(`i18n.pages.${name}.${defaultLocale}: the default locale always has its page`)
  }
  const missingPage = options.missingPage ?? "404"
  if (missingPage !== "404" && missingPage !== "redirect" && missingPage !== "rewrite")
    fail(`i18n.missingPage must be "404", "redirect" or "rewrite" (got ${JSON.stringify(missingPage)})`)
  const domains = resolveDomains(options.locales, locales, options.strategy !== undefined)
  const localizeLinks = options.localizeLinks ?? true
  if (typeof localizeLinks !== "boolean")
    fail(`i18n.localizeLinks must be a boolean (got ${JSON.stringify(localizeLinks)})`)
  const split = options.split ?? false
  if (split !== false && split !== "route")
    fail(`i18n.split ${JSON.stringify(split)} is not supported; use false or "route"`)
  const dropUnusedKeys = options.dropUnusedKeys ?? false
  if (typeof dropUnusedKeys !== "boolean")
    fail(`i18n.dropUnusedKeys must be a boolean (got ${JSON.stringify(dropUnusedKeys)})`)
  const keepKeys = options.keepKeys ?? []
  if (!Array.isArray(keepKeys) || keepKeys.some((glob) => typeof glob !== "string" || glob === ""))
    fail('i18n.keepKeys must be an array of key globs such as "status.*"')
  const syntax = options.syntax ?? "mf1"
  if (syntax !== "mf1" && syntax !== "mf2") fail(`i18n.syntax must be "mf1" or "mf2" (got ${JSON.stringify(syntax)})`)
  const { catalog } = options
  if (catalog !== undefined && (typeof catalog !== "string" || catalog === "")) fail(catalogMissing(catalog))
  return {
    locales,
    defaultLocale,
    strategy,
    redirectToDefaultLocale,
    detect: { cookie, redirect: options.detect?.redirect ?? (domains ? false : "root") },
    pages: options.pages ?? {},
    timeZone,
    missingPage,
    fallback,
    localizeLinks,
    split,
    dropUnusedKeys,
    keepKeys,
    syntax,
    ...(catalog === undefined ? {} : { catalog }),
    ...(domains ? { domains } : {}),
  }
}
