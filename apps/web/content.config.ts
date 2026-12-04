import { defineCollection, defineContentConfig } from "@hamur/content"
import { docsLoader } from "./build/docs-loader.ts"

export default defineContentConfig({
  collections: {
    docs: defineCollection({ type: "page", loader: docsLoader() }),
  },
})
