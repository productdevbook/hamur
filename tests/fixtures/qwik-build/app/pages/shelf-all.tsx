import { component$ } from "@qwik.dev/core"
import { One, Three, Two } from "../components/shelf/index.ts"

export default component$(() => (
  <main>
    <One />
    <Two />
    <Three />
  </main>
))
