import { component$ } from "@qwik.dev/core"
import { Island } from "@hamur/adapter-qwik"
import First from "#app/islands/react/Counter"

export default component$(() => (
  <main>
    <h1>Visible</h1>
    <div style={{ height: "300vh" }} />
    <Island component={First} props={{ start: 21, label: "React" }} on="visible" />
  </main>
))
