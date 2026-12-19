import { addImageBlobStore } from "@hamur/image"
import { createResolver, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "avatars" },
  setup() {
    addImageBlobStore(createResolver(import.meta.url).resolve("./blob-store.ts"), "/avatars/")
  },
})
