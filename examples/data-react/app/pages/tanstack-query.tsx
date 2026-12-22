import { useState } from "react"
import { useData, read } from "@hamur/adapter-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { addTodo, listTodos } from "#server"

export const reads = { todos: read(listTodos) }

export default function Todos() {
  const { todos: seed } = useData(reads)
  const queryClient = useQueryClient()
  const [title, setTitle] = useState("")
  const todos = useQuery({ queryKey: ["todos"], queryFn: () => listTodos(), initialData: seed, staleTime: 30_000 })
  const add = useMutation({
    mutationFn: (value: string) => addTodo({ title: value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
  })

  return (
    <main>
      <h1>TanStack Query</h1>
      <ul>
        {todos.data.map((todo) => (
          <li key={todo.id}>{todo.title}</li>
        ))}
      </ul>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          add.mutate(title)
          setTitle("")
        }}
      >
        <input value={title} onChange={(event) => setTitle(event.target.value)} />
        <button disabled={add.isPending}>Add</button>
      </form>
    </main>
  )
}
