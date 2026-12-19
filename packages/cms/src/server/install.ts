/// <reference path="../env.d.ts" />
import { store } from "#hamur/cms/files"
import { baseURL } from "#hamur/cms/tenancy"
import { setDbStore } from "@hamur/content/db"
import { useDatabase } from "@hamur/db/server"
import { definePlugin } from "hamur/server"
import { createEntryStore } from "./entries.ts"
import { mediaReader } from "./media-app.ts"
import { searchIndexes } from "./site-search.ts"

/** The server plugin that answers the collections with `store: "db"` from `cms_entries` on `connection`; `maxValues` is set for D1. */
export const installEntries = (connection: string, maxValues?: number) =>
  definePlugin(() =>
    setDbStore({
      ...createEntryStore({
        database: () => useDatabase(connection),
        app: Object.keys(store.collections),
        media: (event) => ({ baseURL, read: (ids) => mediaReader.files(event!, ids) }),
        ...(maxValues === undefined ? {} : { maxValues }),
      }),
      searchIndex: searchIndexes.reader,
    }),
  )
