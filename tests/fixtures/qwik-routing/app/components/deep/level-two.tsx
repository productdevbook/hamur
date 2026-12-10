import { component$ } from "@qwik.dev/core"
import { LevelThree } from "./level-three.tsx"

export const LevelTwo = component$(() => (
  <div>
    <p>Level two</p>
    <LevelThree />
  </div>
))
