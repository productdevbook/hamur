import { component$ } from "@qwik.dev/core"
import { Filler } from "#app/components/filler.tsx"
import { Throws } from "#app/components/throws.tsx"

export default component$(() => (
  <main>
    <h1>Big late page</h1>
    <Filler />
    <Throws message="thrown after the first flush of a page that does not stream" />
  </main>
))
