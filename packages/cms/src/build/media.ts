import {
  addRouteRules,
  addTemplate,
  createResolver,
  diagnostic,
  DiagnosticError,
  hasModule,
  runtimeName,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import { HAMUR_E7128 } from "../diagnostics/HAMUR_E7128.ts"
import { HAMUR_W7129 } from "../diagnostics/HAMUR_W7129.ts"
import { RUNS_AS_PAGE } from "../server/media-type.ts"
import { mediaFileName, MEDIA_NAME, MEDIA_ROUTE } from "../server/media-url.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { dbCollections } from "./search.ts"

/** The static presets whose host reads the headers of route rules, from `_headers` or `config.json`. */
const SENDS_HEADERS: readonly string[] = [
  "vercel-static",
  "netlify-static",
  "cloudflare-static",
  "cloudflare-pages-static",
]

/**
 * A server sends a file a browser could run as a page as a download. In a static build the host is told to, for the whole library, or such
 * a file is left out with one warning where the preset cannot tell it.
 */
function guardStaticFiles(hamur: HamurContext): void {
  const { preset, prerender } = hamur.options
  if (SENDS_HEADERS.includes(preset)) {
    addRouteRules({ [`${MEDIA_ROUTE}**`]: { headers: { "content-disposition": "attachment" } } })
    return
  }
  const left = new Set<string>()
  prerender.ignore.push((path) => {
    const extension = path.startsWith(MEDIA_ROUTE)
      ? mediaFileName(path.slice(MEDIA_ROUTE.length))?.extension
      : undefined
    if (extension === undefined || !RUNS_AS_PAGE.includes(extension)) return false
    left.add(path)
    return true
  })
  hamur.hooks.hook("prerender:done", (_pages, { checkOnly }) => {
    if (left.size && !checkOnly)
      useLogger("cms").warn(diagnostic(HAMUR_W7129, { files: [...left].toSorted().join(", "), preset }))
    left.clear()
  })
}

/**
 * `#hamur/cms/media`: the `mediaBytes` of each plan, whether the blob driver signs upload URLs, and the image endpoint where it runs.
 * `@hamur/image` reads a `src` below the route of the library from it. A collection of rows named as its API's route is refused.
 */
export async function setupMedia({ plans }: Pick<ResolvedCmsOptions, "plans">, hamur: HamurContext): Promise<void> {
  const limits = Object.entries(plans).flatMap(([name, { mediaBytes }]) =>
    mediaBytes === undefined ? [] : [[name, mediaBytes] as const],
  )
  addTemplate({
    filename: "cms/media",
    server: true,
    getContents: () => {
      const images = hamur.vfs.has("#hamur/image/endpoint")
      return [
        'import { config } from "#hamur/blob/config";',
        ...(images
          ? ['import endpoint from "#hamur/image/endpoint";', 'import options from "#hamur/image/options";']
          : []),
        'export const presigns = config?.driver === "s3";',
        `export const isStatic = ${runtimeName(hamur.options.preset) === "static" && !hamur.options.dev};`,
        `export const plans = ${JSON.stringify(Object.fromEntries(limits))};`,
        images
          ? 'export const images = () => ({ route: `${options.baseURL}${options.path ?? "_hamur/image/"}`, maxBytes: endpoint.maxBytes, maxPixels: endpoint.maxPixels, widths: options.widths });'
          : "export const images = undefined;",
        "",
      ].join("\n")
    },
  })
  if (runtimeName(hamur.options.preset) === "static" && !hamur.options.dev) guardStaticFiles(hamur)
  hamur.hooks.hook("modules:done", async () => {
    if ((await dbCollections(hamur.options.rootDir)).has(MEDIA_NAME)) throw new DiagnosticError(HAMUR_E7128, {})
  })
  if (!hasModule("@hamur/image")) return
  const { addImageBlobStore } = await import("@hamur/image")
  addImageBlobStore(createResolver(import.meta.url).resolve("../server/image-store.ts"), MEDIA_ROUTE)
}
