import type { Load } from "hamur/app"
import { loadRoom } from "#server"

export const load = (() => loadRoom()) satisfies Load
