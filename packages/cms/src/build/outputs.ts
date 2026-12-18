import { addTemplate, createResolver, hasModule, type HamurContext } from "hamur/kit"
import { dbCollectionsOf } from "./search.ts"

/** The names of the page collections with `store: "db"`, mixed ones too, in the order of `content.config.ts`. */
export async function dbPages(rootDir: string): Promise<string[]> {
  return (await dbCollectionsOf(rootDir)).filter(([, { type }]) => type === "page").map(([name]) => name)
}

/** `#hamur/cms/outputs`, the page collections `<path>.md` and the sitemap read; with `@hamur/seo`, the CMS's sitemap source. */
export async function setupOutputs(hamur: HamurContext): Promise<void> {
  addTemplate({
    filename: "cms/outputs",
    getContents: async () => `export const pages = ${JSON.stringify(await dbPages(hamur.options.rootDir))};\n`,
  })
  if (!hasModule("@hamur/seo")) return
  const { addSitemapSource } = await import("@hamur/seo")
  addSitemapSource(createResolver(import.meta.url).resolve("../server/sitemap.ts"))
}
