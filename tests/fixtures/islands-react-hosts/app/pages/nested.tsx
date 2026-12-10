import { Island } from "@hamur/adapter-react"
import PreactHolder from "#app/islands/preact/Holder"
import VueCounter from "#app/islands/vue/Counter"

export default function Nested() {
  return (
    <main>
      <h1>Nested</h1>
      <Island component={PreactHolder} props={{}}>
        <Island component={VueCounter} props={{ start: 5, label: "Held" }} />
      </Island>
    </main>
  )
}
