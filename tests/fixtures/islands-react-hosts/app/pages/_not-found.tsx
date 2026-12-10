import { Island } from "@hamur/adapter-react"
import SvelteCounter from "#app/islands/svelte/Counter"

export default function NotFound() {
  return (
    <main>
      <h1>Not found</h1>
      <Island component={SvelteCounter} props={{ start: 40, label: "Lost" }} />
    </main>
  )
}
