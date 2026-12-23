import { Link, read, searchParam, useData } from "@hamur/adapter-preact"
import { pageTodos } from "#server"

export const reads = { page: read(pageTodos, { cursor: searchParam("cursor"), limit: 10 }) }

export default function Todos() {
  const { items, nextCursor } = useData(reads).page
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
