import { component$ } from "@qwik.dev/core"
import Map from "../components/Map.client.tsx"

export default component$(() => (
  <main>
    <h1>Client part</h1>
    <Map label="north" />
  </main>
))
