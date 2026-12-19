import { useBlob } from "@hamur/blob/server"
import type { ImageBlobStore } from "@hamur/image"
import { useSiteConfig } from "hamur/server"

export default {
  allow: (key, event) => `${useSiteConfig(event).tenant}/avatars/${key}`,
  get: (pathname) => useBlob().get(pathname),
} satisfies ImageBlobStore
