import { defineTask } from "hamur/server"
import type { SearchRun } from "../search-index.ts"
import { searchIndexes } from "../site-search.ts"

export default defineTask({
  description: "Build the search index of one collection of cms.search.collections for a tenant and store it",
  run: (run: SearchRun, ctx) => searchIndexes.run(run, ctx),
})
