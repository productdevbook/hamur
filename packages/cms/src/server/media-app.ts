/// <reference path="../env.d.ts" />
import { images, plans, presigns } from "#hamur/cms/media"
import { connection } from "#hamur/cms/publish"
import { baseURL } from "#hamur/cms/tenancy"
import { useBlob } from "@hamur/blob/server"
import { useDatabase } from "@hamur/db/server"
import { useSiteConfig } from "hamur/server"
import { createMediaFiles } from "./media-files.ts"
import { createMediaUrls } from "./media-url.ts"
import type { MediaSite } from "./media.ts"

const urls = createMediaUrls(baseURL, images)

/** The bytes of the app's media library. */
export const mediaFiles = createMediaFiles({
  db: () => useDatabase(connection),
  store: useBlob,
  tenant: (event) => useSiteConfig(event).tenant,
  urls,
  baseURL,
  presigns,
})

/** What the functions of the library need of the app, for one site. */
export const mediaLibrary = (): Pick<MediaSite, "store" | "plans" | "urls" | "uploadURL"> => ({
  store: useBlob(),
  plans,
  urls,
  uploadURL: mediaFiles.uploadURL,
})
