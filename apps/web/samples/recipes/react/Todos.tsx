import { useApi } from "./use-api.ts"

export default function Todos() {
  const todos = useApi<{ id: number; title: string }[]>("/todos")
  if (todos.status === "pending") return <p>Loading</p>
  return (
    <ul>
      {todos.data?.map((todo) => (
        <li key={todo.id}>{todo.title}</li>
      ))}
    </ul>
  )
}
