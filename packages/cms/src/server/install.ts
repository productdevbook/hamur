/// <reference path="../env.d.ts" />
import { blocksFingerprint } from "#hamur/cms/blocks"
import { markdown, store } from "#hamur/cms/files"
import { setDbStore } from "@hamur/content/db"
import { useDatabase } from "@hamur/db/server"
import { definePlugin } from "hamur/server"
import { createEntryStore } from "./entries.ts"
import { checkEntries } from "./site-entries.ts"
import { searchIndexes } from "./site-search.ts"

/** The most values a statement of the CMS's connection binds, as the door says it; `undefined` for any number. */
export let boundValues: number | undefined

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
        ...(maxValues === undefined ? {} : { maxValues }),
      }),
      searchIndex: searchIndexes.reader,
    })
  })
