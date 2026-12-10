import { Island } from "@hamur/adapter-react"
import Badge from "#app/islands/solid/Badge"

export default function LayerIsland() {
  return (
    <main>
      <h1>Layer island by the app's specifier</h1>
      <Island component={Badge} props={{ label: "Shared" }} />
    </main>
  )
}
