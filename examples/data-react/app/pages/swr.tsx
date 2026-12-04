import { useState } from "react"
import { useData } from "@hamur/adapter-react"
import useSWR from "swr"
import type { Todo } from "../../shared/todo.ts"
import { addTodo, listTodos } from "#server"

export default function Todos() {
  const { todos: seed } = useData<{ todos: Todo[] }>()
  const [title, setTitle] = useState("")
  const { data, mutate } = useSWR("todos", () => listTodos(), { fallbackData: seed, revalidateIfStale: false })

  return (
    <main>
      <h1>SWR</h1>
      <ul>
        {data?.map((todo) => (
          <li key={todo.id}>{todo.title}</li>
        ))}
      </ul>
      <form
        onSubmit={async (event) => {
          event.preventDefault()
          await addTodo({ title })
          setTitle("")
          await mutate()
        }}
      >
        <input value={title} onChange={(event) => setTitle(event.target.value)} />
        <button>Add</button>
      </form>
    </main>
  )
}
