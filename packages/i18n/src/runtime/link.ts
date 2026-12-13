import type { LinkResolver } from "hamur/app"
import type { I18nRuntime } from "../types.ts"
import { createMatcher, type Matcher } from "./match.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5842 } from "hamur/diagnostics/i18n/HAMUR_E5842"

const UNLOCALIZED = /^\/(?:api|_hamur)(?:[/?#]|$)/
const FILE = /\.[A-Za-z0-9]+$/

/** A path whose first segment is a prefixed locale's code is already localized, as `switchLocalePath` writes one. */
function namesLocale(i18n: I18nRuntime, to: string): boolean {
  const segment = /^\/([^/?#]*)/.exec(to)![1]!
  return i18n.localeOf(to).code === segment
}

/** The matcher over server route patterns, built once and shared by every resolver of the process. */
export function serverRouteMatcher(patterns: readonly string[]): Matcher {
  return createMatcher({
    copies: [],
    routes: Object.fromEntries(patterns.map((pattern, index) => [String(index), { "": pattern }])),
  })
}

/**
 * The link resolver of `localizeLinks`: `to` in the `locale` prop's locale, the page's by default; `locale={false}`
 * or `""` keeps it. A file (a last segment with an extension), a server route `server` matches, `/api` and
 * `/_hamur` are left as written, since a catch-all page would match them.
 */
export function i18nLinkResolver(i18n: I18nRuntime, server: Matcher): LinkResolver {
  return {
    props: ["locale"],
    resolve(to, { locale }) {
      const path = /^[^?#]*/.exec(to)![0]
      if (locale === false || UNLOCALIZED.test(path) || FILE.test(path) || server.matchPath(path)) return to
      const code = typeof locale === "string" && locale !== "" ? locale : undefined
      if (code === undefined && namesLocale(i18n, to)) return to
      const target = code === undefined ? i18n.locale : i18n.locales.find((info) => info.code === code)
      if (!target) throw new DiagnosticError(HAMUR_E5842, { code: String(code) })
      return i18n.localePath(to, target.code)
    },
  }
}
