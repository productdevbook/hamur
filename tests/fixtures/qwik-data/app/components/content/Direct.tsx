import { Slot, component$ } from "@qwik.dev/core"
import "./direct.css"

export default component$(() => (
  <strong class="direct">
    <Slot />
  </strong>
))
