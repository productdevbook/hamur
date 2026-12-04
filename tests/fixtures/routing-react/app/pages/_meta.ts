import analytics from "../middleware/analytics.ts"
import legacy from "../middleware/legacy.ts"

export const meta = { middleware: [analytics, legacy] }
