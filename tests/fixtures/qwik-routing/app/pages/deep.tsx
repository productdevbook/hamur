import { component$ } from "@qwik.dev/core"
import { LevelOne } from "#app/components/deep/level-one.tsx"

export default component$(() => (
  <main>
    <h1>Deep page</h1>
    <LevelOne />
  </main>
))
