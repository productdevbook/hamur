import { component$ } from "@qwik.dev/core"
import Map from "#app/components/Map.client.tsx"

export default component$(() => (
  <main>
    <h1>Client below</h1>
    <div style={{ height: "4000px" }} />
    <Map label="below" />
  </main>
))
