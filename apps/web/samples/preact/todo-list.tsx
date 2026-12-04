import { Link, useData } from "@hamur/adapter-preact"

interface TodoPage {
  items: Array<{ id: number; title: string }>
  nextCursor: string | null
}

export default function Todos() {
  const { items, nextCursor } = useData<TodoPage>()
  return (
    <main>
      <ul>
        {items.map((todo) => (
          <li key={todo.id}>{todo.title}</li>
        ))}
      </ul>
      {nextCursor ? <Link to={`/todos?cursor=${nextCursor}`}>Next page</Link> : <p>That is every todo.</p>}
    </main>
  )
}
