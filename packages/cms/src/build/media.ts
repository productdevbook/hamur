import { addTemplate, createResolver, hasModule, type HamurContext } from "hamur/kit"
import type { ResolvedCmsOptions } from "../types.ts"

/**
 * `#hamur/cms/media`: the `mediaBytes` of each plan, whether the blob driver signs upload URLs, and the image endpoint where it runs.
 * With `@hamur/image` its endpoint reads the media library in place of `@hamur/blob`.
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
        `export const plans = ${JSON.stringify(Object.fromEntries(limits))};`,
        images
          ? 'export const images = () => ({ route: `${options.baseURL}${options.path ?? "_hamur/image/"}`, prefix: endpoint.blobPrefix, maxBytes: endpoint.maxBytes, maxPixels: endpoint.maxPixels, widths: options.widths });'
          : "export const images = undefined;",
        "",
      ].join("\n")
    },
  })
  if (!hasModule("@hamur/image")) return
  const { addImageBlobStore } = await import("@hamur/image")
  addImageBlobStore(createResolver(import.meta.url).resolve("../server/image-store.ts"))
}
