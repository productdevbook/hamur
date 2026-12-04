import { useState } from "preact/hooks"
import { useData } from "@hamur/adapter-preact"
import { useMutation, useQuery, useQueryClient } from "@tanstack/preact-query"
import type { Todo } from "../../shared/todo.ts"
import { addTodo, listTodos } from "#server"

export default function Todos() {
  const { todos: seed } = useData<{ todos: Todo[] }>()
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
        <input value={title} onInput={(event) => setTitle(event.currentTarget.value)} />
        <button disabled={add.isPending}>Add</button>
      </form>
    </main>
  )
}
