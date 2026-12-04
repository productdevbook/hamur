import type { Load } from "hamur/app"
import { dashboard } from "#server"

export const load = (() => dashboard()) satisfies Load
