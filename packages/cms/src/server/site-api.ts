/// <reference path="../env.d.ts" />
import { store } from "#hamur/cms/files"
import { baseURL } from "#hamur/cms/tenancy"
import { createCollectionReader } from "./collections.ts"
import { createEntriesApi } from "./entries-api.ts"
import { createMediaApi } from "./media-api.ts"
import { mediaReader } from "./media-app.ts"
import { database } from "./site-databases.ts"

/** Every collection of `content.config.ts`, whose names no site can take. */
export const appCollections: readonly string[] = Object.keys(store.collections)

/** The collections the request's site made in the admin. */
export const siteCollections = createCollectionReader(database, appCollections)

/** The answer of `/api/_cms/**`. */
export const entriesApi = createEntriesApi({
  store,
  collections: siteCollections,
  baseURL,
  media: createMediaApi(mediaReader),
})
