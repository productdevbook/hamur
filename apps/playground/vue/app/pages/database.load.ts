import { listTodos } from "#server"

export const load = async () => ({ todos: await listTodos() })
