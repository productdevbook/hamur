import { createSignal, For } from "solid-js"
import { useData } from "@hamur/adapter-solid"
import { useMutation, useQuery, useQueryClient } from "@tanstack/solid-query"
import type { Todo } from "../../shared/todo.ts"
import { addTodo, listTodos } from "#server"

export default function Todos() {
  const seed = useData<{ todos: Todo[] }>()
  const queryClient = useQueryClient()
  const [title, setTitle] = createSignal("")
  const todos = useQuery(() => ({
    queryKey: ["todos"],
    queryFn: () => listTodos(),
    initialData: seed().todos,
    staleTime: 30_000,
  }))
  const add = useMutation(() => ({
    mutationFn: (value: string) => addTodo({ title: value }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["todos"] }),
  }))

  return (
    <main>
      <h1>TanStack Query</h1>
      <ul>
        <For each={todos.data}>{(todo) => <li>{todo.title}</li>}</For>
      </ul>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          add.mutate(title())
          setTitle("")
        }}
      >
        <input value={title()} onInput={(event) => setTitle(event.currentTarget.value)} />
        <button disabled={add.isPending}>Add</button>
      </form>
    </main>
  )
}
