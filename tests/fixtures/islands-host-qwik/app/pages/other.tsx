import { component$ } from "@qwik.dev/core"
import { Island } from "@hamur/adapter-qwik"
import First from "#app/islands/react/Counter"
import Second from "#app/islands/solid/Counter"

export default component$(() => (
  <main>
    <h1>Other</h1>
    <Island component={First} props={{ start: 11, label: "React" }} />
    <Island component={Second} props={{ start: 12, label: "Solid" }} on="only" />
  </main>
))
