import type { ImageBlobStore } from "@hamur/image"
import { mediaFiles } from "./media-app.ts"

/** The CMS's media library as the image endpoint reads it; `mediaFiles` is read at a request, since the two modules import each other. */
export default {
  allow: (key, event, v) => mediaFiles.images.allow(key, event, v),
  get: (key) => mediaFiles.images.get(key),
} satisfies ImageBlobStore
