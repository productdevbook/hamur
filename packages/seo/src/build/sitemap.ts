import { relative } from "node:path"
import {
  DiagnosticError,
  addTemplate,
  diagnostic,
  runtimeName,
  slashPath,
  useLogger,
  type RouteRecord,
  type HamurContext,
} from "hamur/kit"
import { sitemapSourcesOf } from "./sources.ts"
import { pageAlternates, readLocales } from "../sitemap/alternates.ts"
import { clean, sitemapPaths } from "../sitemap/paths.ts"
import { resolveSitemap, type ResolvedSitemap } from "../sitemap/options.ts"
import { slashForm } from "hamur/server/internal"
import { optionsOf } from "./modules.ts"
import { yieldToApp } from "./own.ts"
import { HAMUR_E6408 } from "../diagnostics/HAMUR_E6408.ts"
import { HAMUR_W6411 } from "../diagnostics/HAMUR_W6411.ts"

const PATH = "/sitemap.xml"
export const PART_ROUTE = "/sitemap-:n.xml"

const flatten = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [...(route.pathless ? [] : [route]), ...flatten(route.children)])

/** Under `app.trailingSlash: "always"` a listed page path ends in `/`, by the one rule of the handler and the client. */
export const slashed = (path: string): string => slashForm(path, "/") ?? path

const hash = (text: string): string => {
  let value = 5381
  for (let index = 0; index < text.length; index++) value = ((value * 33) ^ text.charCodeAt(index)) >>> 0
  return value.toString(36)
}

const moduleSource = (values: Record<string, unknown>, modules = ""): string =>
  Object.entries(values)
    .map(([name, value]) => `export const ${name} = ${JSON.stringify(value)};\n`)
    .join("") + `export const modules = [${modules}];\n`

/** `listed` keeps the URL list in the build for `seo.llms` while `seo.sitemap` serves no file. */
export function setupSitemap(served: ResolvedSitemap | undefined, hamur: HamurContext, listed = false): void {
  const own = yieldToApp(hamur, PATH, served !== undefined, [PART_ROUTE])
  const sitemap = served ?? (listed ? resolveSitemap(true) : undefined)
  if (!sitemap) {
    addTemplate({
      filename: "seo/sitemap",
      getContents: () =>
        moduleSource({ paths: [], alternates: {}, sources: [], chunkSize: 50_000, baseURL: "/", signature: "" }),
    })
    return
  }
  const { baseURL } = hamur.options.app
  if (served && hamur.options.site.url === undefined && !process.env.HAMUR_SITE_URL)
    useLogger("seo").warn(diagnostic(HAMUR_W6411, { path: PATH }))

  hamur.hooks.hook("server:extend", (records) => {
    if (!own.served()) return
    sitemap.sources.forEach((source, index) => {
      if (
        !records.some((record) => record.path === source && (record.method === undefined || record.method === "GET"))
      ) {
        throw new DiagnosticError(HAMUR_E6408, { index, source: JSON.stringify(source) })
      }
    })
  })

  addTemplate({
    filename: "seo/sitemap",
    getContents: (ctx, module) => {
      const files = sitemapSourcesOf(hamur).map((file) => ({
        name: slashPath(relative(hamur.options.rootDir, file)),
        file,
      }))
      const loaders = files
        .map(
          ({ name, file }) =>
            `\n  { name: ${JSON.stringify(name)}, load: () => import(${JSON.stringify(module.importPath(file))}) },`,
        )
        .join("")
      const names = files.map(({ name }) => name)
      const pages = flatten(ctx.routes)
      const paths = sitemapPaths({
        pages: pages.map((route) => route.path),
        listed: Array.isArray(ctx.options.prerender.routes) ? ctx.options.prerender.routes : [],
        rules: ctx.routeRules,
        exclude: sitemap.exclude,
        caseSensitive: ctx.options.app.caseSensitive,
      })
      const locales = readLocales(optionsOf(ctx.options, "i18n"))
      const alternates = locales ? pageAlternates(pages, locales, new Set(paths), clean) : {}
      if (hamur.options.app.trailingSlash === "always") {
        return moduleSource(
          {
            paths: paths.map(slashed),
            alternates: Object.fromEntries(
              Object.entries(alternates).map(([path, list]) => [
                slashed(path),
                list.map(([hreflang, other]): [string, string] => [hreflang, slashed(other)]),
              ]),
            ),
            sources: sitemap.sources,
            chunkSize: sitemap.chunkSize,
            baseURL,
            signature: hash(JSON.stringify([paths, alternates, sitemap.sources, names, "always"])),
          },
          loaders,
        )
      }
      return moduleSource(
        {
          paths,
          alternates,
          sources: sitemap.sources,
          chunkSize: sitemap.chunkSize,
          baseURL,
          signature: hash(JSON.stringify([paths, alternates, sitemap.sources, names])),
        },
        loaders,
      )
    },
  })

  if (served && runtimeName(hamur.options.preset) === "static") {
    hamur.hooks.hook("prerender:routes", (routes) => {
      if (own.served()) routes.add(PATH)
    })
  }
}
