import { For, Show } from "solid-js"
import { Link, read, searchParam, useData } from "@hamur/adapter-solid"
import { pageTodos } from "#server"

export const reads = { page: read(pageTodos, { cursor: searchParam("cursor"), limit: 10 }) }

export default function Todos() {
  const data = useData(reads)
  return (
    <main>
      <ul>
        <For each={data().page.items}>{(todo) => <li>{todo.title}</li>}</For>
      </ul>
      <Show when={data().page.nextCursor} fallback={<p>That is every todo.</p>}>
        <Link to={`/todos?cursor=${data().page.nextCursor}`}>Next page</Link>
      </Show>
    </main>
  )
}
