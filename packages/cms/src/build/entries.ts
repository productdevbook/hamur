import { setDbStore, type DbStore, type QueriedCollection } from "@hamur/content/db"
import { runtimeName, type HamurContext } from "hamur/kit"
import type { ParseMarkdownOptions } from "hamur/markdown"
import { D1_MAX_VALUES } from "../server/d1.ts"
import { createEntryCheck, createEntryStore } from "../server/entries.ts"
import { createMediaUrls } from "../server/media-url.ts"
import { mediaOf } from "../server/media.ts"
import type { ResolvedCmsOptions } from "../types.ts"
import { readBlocks } from "./blocks.ts"
import { connectionOf, dbCli } from "./db.ts"
import type { EntriesPlugin } from "./door.ts"
import { contentCollections } from "./search.ts"

type Databases = { use(name: string): import("@hamur/db").Database; close(): Promise<void> }

/** The `markdown` options and `site.url` the fields made from a row's body follow; highlighting and plugins run on files alone. */
export function rowMarkdown({ options: { markdown, site } }: HamurContext): ParseMarkdownOptions {
  const { toc, contentHeading, wordsPerMinute, externalLinks, headingLinks, headingLinkDepth } = markdown
  return {
    toc,
    contentHeading,
    wordsPerMinute,
    externalLinks,
    headingLinks,
    headingLinkDepth,
    ...(site?.url === undefined ? {} : { siteUrl: site.url }),
  }
}

/**
 * On a server preset and under `hamur dev` the rows are read at run time, through the door's plugin. A static build reads the
 * base site's published rows through the connection as the prerender opens it, at the first query `@hamur/content` runs for its
 * outputs, once the build's migrations ran, and hands each media file their bodies name to the prerender, which writes it; a context that
 * only runs a command opens nothing. Returns what the door's plugin
 * reads, set in `modules:done`, where the app's `@hamur/db` resolves; `undefined` for a static build.
 */
export function setupEntries(
  { connection }: ResolvedCmsOptions,
  hamur: HamurContext,
): (() => EntriesPlugin | undefined) | undefined {
  if (runtimeName(hamur.options.preset) === "static" && !hamur.options.dev) {
    let cli: string | undefined
    hamur.hooks.hook("modules:done", () => void (cli = dbCli(hamur)))
    let rows: Promise<DbStore> | undefined
    let opened: { close(): Promise<void> } | undefined
    const close = () => {
      const databases = opened
      opened = undefined
      return databases?.close()
    }
    const { baseURL } = hamur.options.app
    const shown = new Set<string>()
    hamur.hooks.hook("prerender:routes", (routes) => {
      for (const url of shown) routes.add(url.slice(baseURL.replace(/\/+$/, "").length))
    })
    hamur.hooks.hook("build:done", close)
    hamur.hooks.hook("close", close)
    const open = () =>
      (rows ??= (async () => {
        const { prerenderDatabases } = (await import(cli ?? dbCli(hamur))) as {
          prerenderDatabases(hamur: HamurContext): Promise<Databases | undefined>
        }
        const databases = (opened = (await prerenderDatabases(hamur))!)
        const urls = createMediaUrls(baseURL)
        const blocks = await readBlocks(hamur)
        const schemas = new Map(blocks.map(({ name, schema }) => [name, schema]))
        const database = () => databases.use(connection)
        return createEntryStore({
          database,
          media: () => ({
            baseURL,
            schemaOf: (tag) => schemas.get(tag),
            read: async (ids) => {
              const files = await mediaOf({ db: database(), tenant: "base", urls }, ids)
              for (const { url } of files.values()) shown.add(url)
              return files
            },
          }),
          request: async () => ({ tenant: "base", drafts: false, now: new Date() }),
          app: (await contentCollections(hamur.options.rootDir)) as Record<string, Pick<QueriedCollection, "type">>,
          markdown: rowMarkdown(hamur),
          check: createEntryCheck(database, {
            list: blocks,
            schemas: Object.fromEntries(blocks.map(({ name, propsSchema }) => [name, propsSchema])),
          }),
        })
      })())
    setDbStore({
      query: async (grant, query, event) => (await open()).query(grant, query, event),
      merge: async (grant, files, event) => (await open()).merge(grant, files, event),
    })
    return undefined
  }
  let plugin: EntriesPlugin | undefined
  hamur.hooks.hook("modules:done", async () => {
    const { connector } = await connectionOf(hamur, connection)
    plugin = { connection, ...(connector === "d1" ? { maxValues: D1_MAX_VALUES } : {}) }
  })
  return () => plugin
}
