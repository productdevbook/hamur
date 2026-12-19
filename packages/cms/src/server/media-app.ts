/// <reference path="../env.d.ts" />
import { images, isStatic, presigns } from "#hamur/cms/media"
import { connection } from "#hamur/cms/publish"
import { baseURL, limits } from "#hamur/cms/tenancy"
import { useBlob } from "@hamur/blob/server"
import { useDatabase } from "@hamur/db/server"
import { useSiteConfig } from "hamur/server"
import { createMediaFiles } from "./media-files.ts"
import { createMediaReader } from "./media-reader.ts"
import { createMediaUrls, type MediaUrls } from "./media-url.ts"
import type { MediaSite } from "./media.ts"

let made: MediaUrls | undefined
/** Made at the first request: the image endpoint's module imports this one for its store, so its values are not there yet when this loads. */
const urls = () => (made ??= createMediaUrls(baseURL, images?.()))

const database = () => useDatabase(connection)

/** The app's one reader of the library for its pages, so `useMedia` and the bodies of a page share a query. */
export const mediaReader = createMediaReader({ database, urls, isStatic })

/** The bytes of the app's media library. */
export const mediaFiles = createMediaFiles({
  db: database,
  store: useBlob,
  tenant: (event) => useSiteConfig(event).tenant,
  urls,
  baseURL,
  presigns,
})

/** What the functions of the library need of the app, for one site. */
export const mediaLibrary = (): Pick<MediaSite, "store" | "limits" | "urls" | "uploadURL"> => ({
  store: useBlob(),
  limits,
  urls: urls(),
  uploadURL: mediaFiles.uploadURL,
})
