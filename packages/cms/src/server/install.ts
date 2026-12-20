/// <reference path="../env.d.ts" />
import { blocks, blocksFingerprint } from "#hamur/cms/blocks"
import { markdown, store } from "#hamur/cms/files"
import { isStatic } from "#hamur/cms/media"
import { locales } from "#hamur/cms/locales"
import { baseURL } from "#hamur/cms/tenancy"
import { setDbStore } from "@hamur/content/db"
import { useDatabase } from "@hamur/db/server"
import { definePlugin, useSiteConfig } from "hamur/server"
import { declaresAction } from "hamur/server/internal"
import { FORM_BLOCK } from "../form.ts"
import { allows } from "./admin/access.ts"
import { createEntryStore } from "./entries.ts"
import { mediaReader } from "./media-app.ts"
import { checkEntries } from "./site-entries.ts"
import { searchIndexes } from "./site-search.ts"

/** The most values a statement of the CMS's connection binds, as the door says it; `undefined` for any number. */
export let boundValues: number | undefined

/** The JSON Schema of the props of each block, by its Markdown name. */
const blockSchemas = new Map(blocks.map(({ name, schema }) => [name, schema]))

/** The server plugin that answers the collections with `store: "db"` from `cms_entries` on `connection`; `maxValues` is set for D1. */
export const installEntries = (connection: string, maxValues?: number) =>
  definePlugin(() => {
    boundValues = maxValues
    setDbStore({
      ...createEntryStore({
        database: () => useDatabase(connection),
        app: store.collections,
        markdown,
        check: checkEntries,
        blocksFingerprint,
        media: (event) => ({
          baseURL,
          schemaOf: (tag) => blockSchemas.get(tag),
          read: (ids) => mediaReader.files(event!, ids),
        }),
        ...(isStatic || !blockSchemas.has(FORM_BLOCK) ? {} : { forms: { baseURL } }),
        ...(locales ? { defaultLocale: locales.defaultLocale } : {}),
        ...(maxValues === undefined ? {} : { maxValues }),
      }),
      // An app's copy of the policies from before the action has no answer for it, which keeps the collection closed.
      mayView: async (event, collection) =>
        (await declaresAction("Cms::view")) && allows(event, useSiteConfig(event).tenant, "Cms::view", { collection }),
      searchIndex: (grant) => searchIndexes.reader(grant),
    })
  })
