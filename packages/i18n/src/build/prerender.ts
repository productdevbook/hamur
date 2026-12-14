import { diagnostic, useLogger } from "hamur/kit"
import { createMatcher } from "../runtime/match.ts"
import type { I18nSetup } from "../types.ts"
import { routeTableOf } from "./routes.ts"
import { HAMUR_W5834 } from "../diagnostics/HAMUR_W5834.ts"

/** On a static preset the one URL of a page under `no_prefix` is written in the default locale only. */
export const noPrefixPrerenderWarning = (defaultLocale: string): string =>
  "[hamur] i18n: no_prefix prerenders only the default locale (" +
  defaultLocale +
  "); other locales render at request time"

export const isStaticPreset = (preset: string): boolean =>
  preset === "static" || preset.endsWith("-static") || preset === "github-pages" || preset === "gitlab-pages"

/**
 * Every seeded page is also seeded in every other locale. Under `no_prefix` a page has one URL: a server
 * preset prerenders no page (a `prerender.ignore` entry), so each renders in the request's locale; a static preset writes it in
 * the default locale and the build warns once. With domains the host picks the locale, so no page is prerendered either.
 */
export const setupPrerender: I18nSetup = (options, hamur) => {
  if (options.strategy === "no_prefix" || options.domains) {
    if (options.domains || !isStaticPreset(hamur.options.preset)) {
      hamur.options.prerender.ignore.push((path) => createMatcher(routeTableOf(hamur)).matchPath(path) !== undefined)
      return
    }
    let warned = false
    hamur.hooks.hook("prerender:routes", (seeds) => {
      if (seeds.size === 0 || warned) return
      warned = true
      useLogger("hamur").warn(
        diagnostic(HAMUR_W5834, { text: noPrefixPrerenderWarning(options.defaultLocale).replace(/^\[hamur\] /, "") }),
      )
    })
    return
  }
  hamur.hooks.hook("prerender:routes", (seeds) => {
    const table = routeTableOf(hamur)
    const { matchPath, buildPath } = createMatcher(table)
    const hidden = (name: string, code: string) =>
      options.missingPage === "404" && table.missing?.[name]?.includes(code)
    for (const seed of [...seeds]) {
      const match = matchPath(seed)
      if (!match || table.missing?.[match.name]?.includes(match.code)) continue
      for (const { code } of options.locales)
        if (code !== match.code && !hidden(match.name, code)) seeds.add(buildPath(match.name, code, match.params))
    }
  })
}
