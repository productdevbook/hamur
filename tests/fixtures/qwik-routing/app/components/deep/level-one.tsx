import { component$ } from "@qwik.dev/core"
import { LevelTwo } from "./level-two.tsx"

export const LevelOne = component$(() => (
  <section>
    <p>Level one</p>
    <LevelTwo />
  </section>
))
