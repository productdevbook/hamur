import "./async-data.ts"
import "./head.ts"
import "./location.ts"
import type { AppContext } from "./app.ts"

/** `app` for code that may read any of its parts, which this module loads with itself. */
export const wholeApp = <T extends AppContext | null | undefined>(app: T): T => app
