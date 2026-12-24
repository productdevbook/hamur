import { component$ } from "@qwik.dev/core"
import { Link, read, searchParam, useData } from "@hamur/adapter-qwik"
import { pageTodos } from "#server"

export const reads = { page: read(pageTodos, { cursor: searchParam("cursor"), limit: 10 }) }

export default component$(() => {
  const data = useData(reads)
  const { items, nextCursor } = data.value.page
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
})
