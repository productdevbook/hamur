/// <reference path="../env.d.ts" />
import { blocksFingerprint } from "#hamur/cms/blocks"
import { markdown, store } from "#hamur/cms/files"
import { connection } from "#hamur/cms/publish"
import { accessFingerprint, collections, maxBytes, siteTenants, tenancy } from "#hamur/cms/search"
import { baseURL } from "#hamur/cms/tenancy"
import { useBlob } from "@hamur/blob/server"
import { appGrant, readGrant } from "@hamur/content/db"
import { useDatabase } from "@hamur/db/server"
import { enqueue, type TaskName } from "hamur/server"
import { publishedEntries } from "./entries.ts"
import { createLeaveOut } from "./left-out.ts"
import { createSearchIndexes } from "./search-index.ts"
import { database, siteDatabases } from "./site-databases.ts"
import { checkEntries } from "./site-entries.ts"
import { sweptTenants } from "./tenants.ts"

/** The file entries of `collection` when it has files and rows, `undefined` for any other collection. */
export const mixedFiles = async (collection: string) =>
  store.collections[collection]?.mixed ? await store.entries(appGrant(collection)) : undefined

/** The app's search indexes of `cms.search.collections`. */
export const searchIndexes = createSearchIndexes({
  collections,
  maxBytes,
  baseURL,
  accessFingerprint,
  blob: useBlob,
  files: async (collection) => (await mixedFiles(collection)) ?? [],
  blocksFingerprint,
  leaveOut: createLeaveOut(database),
  tenants: () => sweptTenants(useDatabase(connection), siteTenants, tenancy),
  entries: async (tenant, collection) => {
    const grant = await readGrant(undefined, collection, "anyone")
    if (typeof grant === "string") return []
    return publishedEntries(
      await siteDatabases.get(tenant),
      {
        tenant,
        grant,
        now: new Date(),
        check: checkEntries,
        // The link a heading gets is no text of it.
        pages: { ...markdown, headingLinks: false },
      },
      await mixedFiles(collection),
    )
  },
  enqueue: (run) => enqueue("cms:search" as TaskName, run as never),
})
