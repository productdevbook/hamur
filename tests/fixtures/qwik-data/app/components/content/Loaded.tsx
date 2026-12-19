import { Slot, component$ } from "@qwik.dev/core"
import "./loaded.css"

export default component$(() => (
  <strong class="loaded">
    <Slot />
  </strong>
))
