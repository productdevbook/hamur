import { addTemplate, createResolver, hasModule, runtimeName, type HamurContext } from "hamur/kit"
import { dbCollectionsOf } from "./search.ts"

/** The names of the page collections with `store: "db"`, mixed ones too, in the order of `content.config.ts`. */
export async function dbPages(rootDir: string): Promise<string[]> {
  return (await dbCollectionsOf(rootDir)).filter(([, { type }]) => type === "page").map(([name]) => name)
}

/**
 * `#hamur/cms/outputs`, the page collections `<path>.md` and the sitemap read, what `content.llms` lists and the files of `public/`; with `@hamur/seo`, the CMS's sitemap source, but in a
 * static build, whose sitemap lists the pages it prerenders.
 */
export async function setupOutputs(hamur: HamurContext): Promise<void> {
  addTemplate({
    filename: "cms/outputs",
    server: true,
    getContents: async () =>
      [
        'import paths from "#hamur/client-paths";',
        'export * as llms from "#hamur/content/llms";',
        'export { default as llmsFull } from "#hamur/content/llms-full";',
        "export const publicFiles = paths.public;",
        `export const pages = ${JSON.stringify(await dbPages(hamur.options.rootDir))};`,
        "",
      ].join("\n"),
  })
  const isStatic = runtimeName(hamur.options.preset) === "static" && !hamur.options.dev
  if (isStatic || !hasModule("@hamur/seo")) return
  const { addSitemapSource } = await import("@hamur/seo")
  addSitemapSource(createResolver(import.meta.url).resolve("../server/sitemap.ts"))
}
