import type { HamurLocale, I18nOptions, LocaleInfo, LocaleInput, ResolvedI18nOptions } from "./types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5806 } from "./diagnostics/HAMUR_E5806.ts"
import { HAMUR_E5851 } from "./diagnostics/HAMUR_E5851.ts"
import { HAMUR_E5852 } from "./diagnostics/HAMUR_E5852.ts"
import { HAMUR_E5853 } from "./diagnostics/HAMUR_E5853.ts"
import { HAMUR_E5854 } from "./diagnostics/HAMUR_E5854.ts"
import { HAMUR_E5855 } from "./diagnostics/HAMUR_E5855.ts"
import { HAMUR_E5856 } from "./diagnostics/HAMUR_E5856.ts"
import { HAMUR_E5857 } from "./diagnostics/HAMUR_E5857.ts"
import { HAMUR_E5858 } from "./diagnostics/HAMUR_E5858.ts"
import { HAMUR_E5859 } from "./diagnostics/HAMUR_E5859.ts"
import { HAMUR_E5860 } from "./diagnostics/HAMUR_E5860.ts"
import { HAMUR_E5861 } from "./diagnostics/HAMUR_E5861.ts"
import { HAMUR_E5862 } from "./diagnostics/HAMUR_E5862.ts"
import { HAMUR_E5814 } from "./diagnostics/HAMUR_E5814.ts"

export const CODE = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/
const COOKIE_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/
const STRATEGIES = new Set(["prefix_except_default", "prefix", "prefix_and_default", "no_prefix"])

function resolveLocale(entry: string | LocaleInput, index: number): LocaleInfo {
  const input = typeof entry === "string" ? { code: entry } : entry
  const { code } = input
  if (typeof code !== "string" || !CODE.test(code)) {
    throw new DiagnosticError(HAMUR_E5852, {
      subject: `i18n.locales[${index}].code`,
      value: JSON.stringify(code),
      expected: 'lower-case letters, digits and "-" (like "fr" or "pt-br")',
    })
  }
  const language = input.language ?? code
  try {
    Intl.getCanonicalLocales(language)
  } catch {
    throw new DiagnosticError(HAMUR_E5806, {
      subject: `i18n.locales[${index}].language`,
      value: JSON.stringify(language),
      expected: "a BCP 47 language tag",
    })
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
      throw new DiagnosticError(HAMUR_E5852, {
        subject: `i18n.locales[${index}].domain`,
        value: JSON.stringify(domain),
        expected: `an origin such as ${JSON.stringify(originExample(domain))}`,
      })
    const { code } = locales[index]!
    const host = new URL(origin).host
    const other = byHost.get(host)
    if (other !== undefined)
      throw new DiagnosticError(HAMUR_E5855, {
        other: JSON.stringify(other),
        code: JSON.stringify(code),
        domainsOther: JSON.stringify(domains[other]),
      })
    byHost.set(host, code)
    domains[code] = origin
  })
  const missing = given.indexOf(undefined)
  if (missing !== -1) throw new DiagnosticError(HAMUR_E5856, { missing })
  if (strategySet) throw new DiagnosticError(HAMUR_E5857, {})
  return domains
}

/** The options with their defaults, or the build error of the first value that is wrong. */
export function resolveOptions(input: Partial<I18nOptions> | undefined): ResolvedI18nOptions {
  const options = input ?? {}
  if (!Array.isArray(options.locales) || options.locales.length === 0) throw new DiagnosticError(HAMUR_E5858, {})
  const locales = options.locales.map(resolveLocale)
  const codes = new Set<string>()
  for (const { code } of locales) {
    if (codes.has(code)) throw new DiagnosticError(HAMUR_E5859, { code: JSON.stringify(code) })
    codes.add(code)
  }
  const defaultLocale = options.defaultLocale as string
  if (!codes.has(defaultLocale))
    throw new DiagnosticError(HAMUR_E5806, {
      subject: "i18n.defaultLocale",
      value: JSON.stringify(defaultLocale),
      expected: `in i18n.locales (${[...codes].join(", ")})`,
    })
  const strategy = options.strategy ?? "prefix_except_default"
  if (!STRATEGIES.has(strategy))
    throw new DiagnosticError(HAMUR_E5806, {
      subject: "i18n.strategy",
      value: JSON.stringify(strategy),
      expected: 'supported; use "prefix_except_default", "prefix", "prefix_and_default" or "no_prefix"',
    })
  const redirectToDefaultLocale = options.redirectToDefaultLocale ?? false
  if (redirectToDefaultLocale && strategy !== "prefix")
    throw new DiagnosticError(HAMUR_E5853, {
      subject: "i18n.redirectToDefaultLocale",
      requirement: 'strategy "prefix"',
    })
  if (strategy === "no_prefix" && Object.keys(options.pages ?? {}).length > 0)
    throw new DiagnosticError(HAMUR_E5853, {
      subject: "i18n.pages",
      requirement: "a prefix strategy; no_prefix keeps one path per page",
    })
  if (Object.hasOwn(options, "baseUrl")) throw new DiagnosticError(HAMUR_E5862, {})
  const timeZone = options.timeZone ?? "UTC"
  try {
    new Intl.DateTimeFormat("en", { timeZone })
  } catch {
    throw new DiagnosticError(HAMUR_E5806, {
      subject: "i18n.timeZone",
      value: JSON.stringify(timeZone),
      expected: "a time zone this runtime knows",
    })
  }
  const cookie = options.detect?.cookie ?? "hamur_locale"
  if (cookie !== false && (typeof cookie !== "string" || !COOKIE_NAME.test(cookie)))
    throw new DiagnosticError(HAMUR_E5806, {
      subject: "i18n.detect.cookie",
      value: JSON.stringify(cookie),
      expected: "a valid cookie name",
    })
  const { redirect } = options.detect ?? {}
  if (redirect !== undefined && redirect !== "root" && redirect !== "all" && redirect !== false)
    throw new DiagnosticError(HAMUR_E5806, {
      subject: "i18n.detect.redirect",
      value: JSON.stringify(redirect),
      expected: 'supported; use "root", "all" or false',
    })
  const fallback = options.fallback ?? "default"
  if (fallback !== "default" && fallback !== false) {
    if (typeof fallback !== "object" || fallback === null || Array.isArray(fallback))
      throw new DiagnosticError(HAMUR_E5851, {
        subject: "i18n.fallback",
        expected: '"default", false or an object of locale chains',
        shown: JSON.stringify(fallback),
      })
    for (const [key, chain] of Object.entries(fallback)) {
      if (!codes.has(key))
        throw new DiagnosticError(HAMUR_E5806, {
          subject: "i18n.fallback:",
          value: JSON.stringify(key),
          expected: "in i18n.locales",
        })
      if (!Array.isArray(chain))
        throw new DiagnosticError(HAMUR_E5854, {
          subject: `i18n.fallback[${JSON.stringify(key)}]`,
          expected: "an array of locale codes",
        })
      for (const entry of chain) {
        if (!codes.has(entry))
          throw new DiagnosticError(HAMUR_E5806, {
            subject: `i18n.fallback[${JSON.stringify(key)}]:`,
            value: JSON.stringify(entry),
            expected: "in i18n.locales",
          })
        if (entry === key)
          throw new DiagnosticError(HAMUR_E5860, { key: JSON.stringify(key), key2: JSON.stringify(key) })
      }
    }
  }
  for (const [name, paths] of Object.entries(options.pages ?? {})) {
    if (paths?.[defaultLocale] === false) throw new DiagnosticError(HAMUR_E5861, { name, defaultLocale })
  }
  const missingPage = options.missingPage ?? "404"
  if (missingPage !== "404" && missingPage !== "redirect" && missingPage !== "rewrite")
    throw new DiagnosticError(HAMUR_E5851, {
      subject: "i18n.missingPage",
      expected: '"404", "redirect" or "rewrite"',
      shown: JSON.stringify(missingPage),
    })
  const domains = resolveDomains(options.locales, locales, options.strategy !== undefined)
  const localizeLinks = options.localizeLinks ?? true
  if (typeof localizeLinks !== "boolean")
    throw new DiagnosticError(HAMUR_E5851, {
      subject: "i18n.localizeLinks",
      expected: "a boolean",
      shown: JSON.stringify(localizeLinks),
    })
  const split = options.split ?? false
  if (split !== false && split !== "route")
    throw new DiagnosticError(HAMUR_E5806, {
      subject: "i18n.split",
      value: JSON.stringify(split),
      expected: 'supported; use false or "route"',
    })
  const dropUnusedKeys = options.dropUnusedKeys ?? false
  if (typeof dropUnusedKeys !== "boolean")
    throw new DiagnosticError(HAMUR_E5851, {
      subject: "i18n.dropUnusedKeys",
      expected: "a boolean",
      shown: JSON.stringify(dropUnusedKeys),
    })
  const keepKeys = options.keepKeys ?? []
  if (!Array.isArray(keepKeys) || keepKeys.some((glob) => typeof glob !== "string" || glob === ""))
    throw new DiagnosticError(HAMUR_E5854, {
      subject: "i18n.keepKeys",
      expected: 'an array of key globs such as "status.*"',
    })
  const syntax = options.syntax ?? "mf1"
  if (syntax !== "mf1" && syntax !== "mf2")
    throw new DiagnosticError(HAMUR_E5851, {
      subject: "i18n.syntax",
      expected: '"mf1" or "mf2"',
      shown: JSON.stringify(syntax),
    })
  const { catalog } = options
  if (catalog !== undefined && (typeof catalog !== "string" || catalog === ""))
    throw new DiagnosticError(HAMUR_E5814, { catalog: JSON.stringify(catalog) })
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
