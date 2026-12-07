import { component$ } from "@qwik.dev/core"
import { Filler } from "../components/filler.tsx"
import { Throws } from "../components/throws.tsx"

export default component$(() => (
  <main>
    <h1>Big uncaught page</h1>
    <Filler />
    <Throws message="thrown with no boundary after the first flush" />
  </main>
))
