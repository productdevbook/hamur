import { For } from "solid-js"
import { Link, useData, read } from "@hamur/adapter-solid"
import { queryCollection } from "@hamur/content/query"

const listDocs = () => queryCollection<{ title: string; path: string }>("docs").select("title", "path").all()

export const reads = { pages: read(listDocs) }

export default function Docs() {
  const data = useData(reads)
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
