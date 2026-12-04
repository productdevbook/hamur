import type { Load } from "hamur/app"
import { loadTodos } from "#server"

export const load = (() => loadTodos()) satisfies Load
