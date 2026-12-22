import { useState } from "react"
import { useData, read } from "@hamur/adapter-react"
import useSWR from "swr"
import { addTodo, listTodos } from "#server"

export const reads = { todos: read(listTodos) }

export default function Todos() {
  const { todos: seed } = useData(reads)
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
