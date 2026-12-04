import type { Load } from "hamur/app"
import { loadGroup } from "#server"

export const load = (() => loadGroup()) satisfies Load
