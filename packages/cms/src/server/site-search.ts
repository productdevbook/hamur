/// <reference path="../env.d.ts" />
import { store } from "#hamur/cms/files"
import { connection } from "#hamur/cms/publish"
import { accessFingerprint, collections, maxBytes, siteTenants, tenancy } from "#hamur/cms/search"
import { baseURL } from "#hamur/cms/tenancy"
import { useBlob } from "@hamur/blob/server"
import { useDatabase } from "@hamur/db/server"
import { enqueue, type TaskName } from "hamur/server"
import { publishedEntries } from "./entries.ts"
import { createSearchIndexes } from "./search-index.ts"
import { sweptTenants } from "./tenants.ts"

/** The file entries of `collection` when it has files and rows, `undefined` for any other collection. */
export const mixedFiles = async (collection: string) =>
  store.collections[collection]?.mixed ? await store.entries(collection) : undefined

/** The app's search indexes of `cms.search.collections`. */
export const searchIndexes = createSearchIndexes({
  collections,
  maxBytes,
  baseURL,
  accessFingerprint,
  blob: useBlob,
  files: async (collection) => (await mixedFiles(collection)) ?? [],
  tenants: () => sweptTenants(useDatabase(connection), siteTenants, tenancy),
  entries: async (tenant, collection) =>
    publishedEntries(useDatabase(connection), { tenant, collection, now: new Date() }, await mixedFiles(collection)),
  enqueue: (run) => enqueue("cms:search" as TaskName, run as never),
})
