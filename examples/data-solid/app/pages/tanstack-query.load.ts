import type { Load } from "hamur/app"
import { listTodos } from "#server"

export const load = (async () => ({ todos: await listTodos() })) satisfies Load
