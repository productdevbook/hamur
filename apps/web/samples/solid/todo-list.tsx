import { For, Show } from "solid-js"
import { Link, useData } from "@hamur/adapter-solid"

interface TodoPage {
  items: Array<{ id: number; title: string }>
  nextCursor: string | null
}

export default function Todos() {
  const data = useData<TodoPage>()
  return (
    <main>
      <ul>
        <For each={data().items}>{(todo) => <li>{todo.title}</li>}</For>
      </ul>
      <Show when={data().nextCursor} fallback={<p>That is every todo.</p>}>
        <Link to={`/todos?cursor=${data().nextCursor}`}>Next page</Link>
      </Show>
    </main>
  )
}
