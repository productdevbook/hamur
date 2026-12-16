import { defineConfig } from "hamur"
import queue from "../../modules/queue.ts"
import search from "../../modules/search.ts"
import searchIndex from "../../modules/search-index.ts"
import uploads from "../../modules/uploads.ts"

export default defineConfig(() => ({
  use: [
    queue({ enabled: true, level: 8 }),
    search({ enabled: true, level: 9 }),
    searchIndex({ enabled: true, level: 10 }),
    uploads({ enabled: true, level: 11 }),
  ],
}))
