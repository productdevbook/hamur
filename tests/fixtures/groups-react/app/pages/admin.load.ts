import type { Load } from "hamur/app"
import { loadAdmin } from "#server"

export const load = (() => loadAdmin()) satisfies Load
