import type { PageMeta } from "hamur/app"
import auth from "../middleware/auth.ts"

export const meta: PageMeta = {
  layout: "plain",
  middleware: [auth],
  ssr: false,
}
