import type { Load } from "hamur/app"
import { loadK62App } from "#server"

export const load = (() => loadK62App()) satisfies Load
