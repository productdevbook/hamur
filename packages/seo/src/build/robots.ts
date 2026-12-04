import { addRouteRules, addTemplate, diagnostic, useLogger, type HamurContext } from "hamur/kit"
import { yieldToApp } from "./own.ts"
import { robotsBody } from "../robots/body.ts"
import { resolveRobots } from "../robots/options.ts"

const PATH = "/robots.txt"

type I18nInput = { locales?: unknown; defaultLocale?: unknown; strategy?: unknown }

/** The codes whose pages `@hamur/i18n` copies under `/<code>`. */
function localePrefixes(hamur: HamurContext): string[] {
  const i18n = (hamur.options as unknown as { i18n?: I18nInput }).i18n
  if (!i18n || !Array.isArray(i18n.locales)) return []
  const codes = i18n.locales
    .map((locale: unknown) => (typeof locale === "string" ? locale : (locale as { code?: unknown } | null)?.code))
    .filter((code): code is string => typeof code === "string")
  return i18n.strategy === "prefix" ? codes : codes.filter((code) => code !== i18n.defaultLocale)
}

/** `/robots.txt` from `seo.robots`; the app's own `public/robots.txt` or route wins. */
export function setupRobots(input: unknown, hamur: HamurContext, sitemap: boolean): void {
  const robots = resolveRobots(input)
  const own = yieldToApp(hamur, PATH, robots !== undefined)
  if (!robots) {
    addTemplate({
      filename: "seo/robots",
      getContents: () => 'export const body = "";\nexport const sitemap = null;\n',
    })
    return
  }
  const log = useLogger("seo")
  const { baseURL } = hamur.options.app
  if (baseURL !== "/")
    log.warn(
      diagnostic(
        "HAMUR_W6409",
        `app.baseURL is "${baseURL}": crawlers read robots.txt only at the origin's root, so ${baseURL}robots.txt is not read`,
      ),
    )

  addTemplate({
    filename: "seo/robots",
    getContents: (ctx) => {
      const noindex = Object.entries(ctx.routeRules).flatMap(([pattern, rule]) =>
        !Array.isArray(rule) && !/\s/.test(pattern) && rule.noindex === true ? [pattern] : [],
      )
      const body = robotsBody({ robots, noindex, baseURL, prefixes: localePrefixes(ctx) })
      return `export const body = ${JSON.stringify(body)};\nexport const sitemap = ${JSON.stringify(sitemap ? `${baseURL}sitemap.xml` : null)};\n`
    },
  })
  addRouteRules({ [PATH]: { swr: 600 } })

  if (hamur.options.preset === "static") {
    hamur.hooks.hook("prerender:routes", (routes) => {
      if (own.served()) routes.add(PATH)
    })
  }
}
