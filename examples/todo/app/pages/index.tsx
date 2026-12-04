import { useState, type FormEvent } from "react"
import { useData, useHead } from "@hamur/adapter-react"
import type { Todo, TodosData } from "../../shared/todo.ts"
import { addTodo, removeTodo, toggleTodo } from "#server"

export default function Todos() {
  const data = useData<TodosData>()
  const [todos, setTodos] = useState<Todo[]>(data.todos)
  const [title, setTitle] = useState("")
  const [error, setError] = useState<string>()
  useHead({ title: "Todos" })

  const headers = { "x-csrf-token": data.csrf }

  async function run(action: () => Promise<void>) {
    setError(undefined)
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    return run(async () => {
      const todo = await addTodo({ title }, { headers })
      setTodos((current) => [...current, todo])
      setTitle("")
    })
  }

  const toggle = (id: string) =>
    run(async () => {
      const todo = await toggleTodo({ id }, { headers })
      setTodos((current) => current.map((item) => (item.id === id ? todo : item)))
    })

  const remove = (id: string) =>
    run(async () => {
      await removeTodo({ id }, { headers })
      setTodos((current) => current.filter((item) => item.id !== id))
    })

  return (
    <main>
      <h1>Todos</h1>
      <form onSubmit={add}>
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What needs doing?"
          required
          maxLength={200}
        />
        <button type="submit">Add</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul>
        {todos.map((todo) => (
          <li key={todo.id}>
            <label>
              <input type="checkbox" checked={todo.done} onChange={() => toggle(todo.id)} />
              <span style={{ textDecoration: todo.done ? "line-through" : "none" }}>{todo.title}</span>
            </label>
            <button type="button" onClick={() => remove(todo.id)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
