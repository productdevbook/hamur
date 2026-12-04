import { For } from "solid-js"
import { Link, useData } from "@hamur/adapter-solid"

export default function Docs() {
  const data = useData<{ pages: Array<{ title: string; path: string }> }>()
  return (
    <main>
      <h1>Content</h1>
      <ul>
        <For each={data().pages}>
          {(page) => (
            <li>
              <Link to={page.path}>{page.title}</Link>
            </li>
          )}
        </For>
      </ul>
    </main>
  )
}
