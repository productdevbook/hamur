import { Island } from "@hamur/adapter-react"
import Badge from "#base/islands/solid/Badge"

export default function Layer() {
  return (
    <main>
      <h1>Layer</h1>
      <Island component={Badge} props={{ label: "Layer" }} />
    </main>
  )
}
