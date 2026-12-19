import { addTemplate, createResolver, DiagnosticError, hasModule, runtimeName, type HamurContext } from "hamur/kit"
import { HAMUR_E7128 } from "../diagnostics/HAMUR_E7128.ts"
import { MEDIA_NAME, MEDIA_ROUTE } from "../server/media-url.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { dbCollections } from "./search.ts"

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
  hamur.hooks.hook("modules:done", async () => {
    if ((await dbCollections(hamur.options.rootDir)).has(MEDIA_NAME)) throw new DiagnosticError(HAMUR_E7128, {})
  })
  if (!hasModule("@hamur/image")) return
  const { addImageBlobStore } = await import("@hamur/image")
  addImageBlobStore(createResolver(import.meta.url).resolve("../server/image-store.ts"), MEDIA_ROUTE)
}
