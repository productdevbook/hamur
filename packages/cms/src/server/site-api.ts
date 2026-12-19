/// <reference path="../env.d.ts" />
import { store } from "#hamur/cms/files"
import { connection } from "#hamur/cms/publish"
import { baseURL } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { createCollectionReader } from "./collections.ts"
import { createEntriesApi } from "./entries-api.ts"
import { createMediaApi } from "./media-api.ts"
import { mediaReader } from "./media-app.ts"

/** Every collection of `content.config.ts`, whose names no site can take. */
export const appCollections: readonly string[] = Object.keys(store.collections)

/** The collections the request's site made in the admin. */
export const siteCollections = createCollectionReader(() => useDatabase(connection), appCollections)

/** The answer of `/api/_cms/**`. */
export const entriesApi = createEntriesApi({
  store,
  collections: siteCollections,
  baseURL,
  media: createMediaApi(mediaReader),
})
