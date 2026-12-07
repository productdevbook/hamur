import { component$ } from "@qwik.dev/core"
import { Counter } from "../components/counter.tsx"
import "./home.css"

export default component$(() => (
  <main>
    <h1>Qwik dev</h1>
    <Counter />
  </main>
))
