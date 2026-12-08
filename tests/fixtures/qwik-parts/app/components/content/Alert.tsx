import { Slot, component$ } from "@qwik.dev/core"

export default component$((props: { type: string }) => (
  <div class="alert" data-type={props.type} role="note">
    <div class="alert-title">
      <Slot name="title" />
    </div>
    <div class="alert-body">
      <Slot />
    </div>
  </div>
))
