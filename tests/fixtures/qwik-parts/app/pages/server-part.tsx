import { component$ } from "@qwik.dev/core"
import Card from "../components/Card.server.tsx"

export default component$(() => (
  <main>
    <h1>Server part</h1>
    <Card text="hello" />
  </main>
))
