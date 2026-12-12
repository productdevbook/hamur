import { createError, csrf, std, useSession, useStorage } from "hamur/server"
import type { HamurEvent } from "hamur/server"

const DEV_SESSION_SECRET = "todo-dev-only-session-secret-0123456789"
const DEV_CSRF_SECRET = "todo-dev-only-csrf-secret-9876543210"

export function secrets() {
  return {
    session: process.env.TODO_SESSION_SECRET || (import.meta.dev ? DEV_SESSION_SECRET : ""),
    csrf: process.env.TODO_CSRF_SECRET || (import.meta.dev ? DEV_CSRF_SECRET : ""),
  }
}

export const titleInput = std.object({ title: std.string({ min: 1, max: 200 }) })
export const idInput = std.object({ id: std.string() })

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function visitor(event: HamurEvent) {
  return useSession(event, { password: secrets().session, cookie: { secure: !import.meta.dev } })
}

/** Returns the visitor's session and a CSRF token bound to it; call it on a GET. */
export async function issueToken(event: HamurEvent) {
  const session = await visitor(event)
  return { session, token: await csrf(event, { secret: secrets().csrf, session }) }
}

/** Throws 403 unless the request carries the token issued to this visitor. */
export async function protect(event: HamurEvent) {
  const session = await visitor(event)
  await csrf(event, { secret: secrets().csrf, session })
  return session
}

export function todoId(raw: string | string[] | undefined): string {
  if (typeof raw !== "string" || !ID.test(raw)) throw createError({ status: 404, message: "Todo not found" })
  return raw
}

export interface Todo {
  id: string
  title: string
  done: boolean
  createdAt: number
}

const store = () => useStorage("todos")

export const todoKey = (sessionId: string, id: string) => `${sessionId}:${id}`

export async function listTodos(sessionId: string): Promise<Todo[]> {
  const keys = await store().getKeys(sessionId)
  const todos = await Promise.all(keys.map((key) => store().getItem<Todo>(key)))
  return todos.filter((todo): todo is Todo => todo !== undefined).sort((a, b) => a.createdAt - b.createdAt)
}

export const readTodo = (sessionId: string, id: string) => store().getItem<Todo>(todoKey(sessionId, id))
export const writeTodo = (sessionId: string, todo: Todo) => store().setItem(todoKey(sessionId, todo.id), todo)
export const removeTodo = (sessionId: string, id: string) => store().removeItem(todoKey(sessionId, id))
