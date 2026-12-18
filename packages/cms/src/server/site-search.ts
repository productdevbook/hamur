/// <reference path="../env.d.ts" />
import { store } from "#hamur/cms/files"
import { connection } from "#hamur/cms/publish"
import { collections, maxBytes } from "#hamur/cms/search"
import { baseURL } from "#hamur/cms/tenancy"
import { useBlob } from "@hamur/blob/server"
import { useDatabase } from "@hamur/db/server"
import { enqueue, type TaskName } from "hamur/server"
import { publishedEntries } from "./entries.ts"
import { createSearchIndexes } from "./search-index.ts"

/** The app's search indexes of `cms.search.collections`. */
export const searchIndexes = createSearchIndexes({
  collections,
  maxBytes,
  baseURL,
  blob: useBlob,
  entries: async (tenant, collection) => {
    const files = store.collections[collection]?.mixed ? await store.entries(collection) : undefined
    return publishedEntries(useDatabase(connection), { tenant, collection, now: new Date() }, files)
  },
  enqueue: (run) => enqueue("cms:search" as TaskName, run as never),
})
