import { defineServer } from "hamur/server"
import { internalOnly } from "./internal-only.ts"
import { limitApi } from "./limit-api.ts"
import { limitSearch } from "./limit-search.ts"

export default defineServer({
  middleware: [
    { route: "/api/**", handler: limitApi },
    { route: "/api/search", handler: limitSearch },
    { route: "/admin/**", handler: internalOnly },
  ],
})
