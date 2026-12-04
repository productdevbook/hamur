import { createError, defineHandler, setHeader } from "hamur/server"
import type { Todo, TodosData } from "../shared/todo.ts"
import {
  idInput,
  issueToken,
  listTodos as listOf,
  protect,
  readTodo,
  removeTodo as removeOne,
  titleInput,
  todoId,
  visitor,
  writeTodo,
} from "./utils/todos.ts"

export const loadTodos = defineHandler({
  method: "GET",
  async handler(_, { event }): Promise<TodosData> {
    setHeader(event, "cache-control", "private, no-store")
    const { session, token } = await issueToken(event)
    return { todos: await listOf(session.id), csrf: token }
  },
})

export const listTodos = defineHandler({
  route: "/api/todos",
  method: "GET",
  async handler(_, { event }) {
    return listOf((await visitor(event)).id)
  },
})

export const addTodo = defineHandler({
  route: "/api/todos",
  method: "POST",
  status: 201,
  input: titleInput,
  async handler({ title: text }, { event }): Promise<Todo> {
    const session = await protect(event)
    const title = text.trim()
    if (!title || title.length > 200)
      throw createError({ status: 400, message: "A title of 1 to 200 characters is required" })
    const todo: Todo = { id: crypto.randomUUID(), title, done: false, createdAt: Date.now() }
    await writeTodo(session.id, todo)
    return todo
  },
})

export const toggleTodo = defineHandler({
  route: "/api/todos/:id",
  method: "PATCH",
  input: idInput,
  async handler({ id: raw }, { event }): Promise<Todo> {
    const session = await protect(event)
    const id = todoId(raw)
    const todo = await readTodo(session.id, id)
    if (!todo) throw createError({ status: 404, message: "Todo not found" })
    const toggled = { ...todo, done: !todo.done }
    await writeTodo(session.id, toggled)
    return toggled
  },
})

export const removeTodo = defineHandler({
  route: "/api/todos/:id",
  method: "DELETE",
  input: idInput,
  async handler({ id: raw }, { event }) {
    const session = await protect(event)
    const id = todoId(raw)
    await removeOne(session.id, id)
    return { id }
  },
})
