import type { ImageBlobStore } from "@hamur/image"
import { mediaFiles } from "./media-app.ts"

/** The CMS's media library as the image endpoint reads it. */
export default mediaFiles.images satisfies ImageBlobStore
