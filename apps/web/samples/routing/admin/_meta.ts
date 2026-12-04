import type { PageMeta } from "hamur/app"
import auth from "../../middleware/auth.ts"

export const meta = { middleware: [auth], layout: "admin" } satisfies PageMeta
