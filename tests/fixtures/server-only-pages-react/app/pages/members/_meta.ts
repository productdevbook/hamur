import type { PageMeta } from "hamur/app"
import session from "../../middleware/session.ts"

export const meta = { middleware: [session] } satisfies PageMeta
