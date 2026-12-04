import type { PageMeta } from "hamur/adapter"
import auth from "../middleware/auth.ts"

export const meta: PageMeta = {
  layout: "plain",
  middleware: [auth],
  ssr: false,
}
