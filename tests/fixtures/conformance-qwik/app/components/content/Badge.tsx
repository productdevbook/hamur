import { Slot, component$ } from "@qwik.dev/core"

export default component$((props: { color: string }) => (
  <span class="badge" data-color={props.color}>
    <Slot />
  </span>
))
