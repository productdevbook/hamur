import { Island, Link, useRoute } from "@hamur/adapter-react"
import type { IslandComponent } from "hamur/adapter"

const examples = import.meta.glob<IslandComponent>(["#app/islands/solid/*", "#app/islands/vue/*"], {
  eager: true,
  import: "default",
})

export default function Pick() {
  const library = useRoute().query.library === "vue" ? "vue" : "solid"
  const counter = examples[`#app/islands/${library}/Counter.${library === "vue" ? "vue" : "tsx"}`]!
  return (
    <main>
      <h1>Pick</h1>
      <Link to="/pick?library=solid">Solid example</Link>
      <Link to="/pick?library=vue">Vue example</Link>
      <Island component={counter} props={{ start: 8, label: "Picked" }} />
    </main>
  )
}
