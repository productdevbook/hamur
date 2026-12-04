import { Portal, Show } from "@solidjs/web"

export default function Teleports() {
  return (
    <main>
      <Portal mount={document.getElementById("teleports")!}>
        <p id="m">x</p>
      </Portal>
      <Show when>
        <Portal mount={document.querySelector("#modals")!}>
          <i>q</i>
        </Portal>
      </Show>
      <Portal>
        <b>y</b>
      </Portal>
      <Portal mount={document.body}>
        <u>z</u>
      </Portal>
      <span>after</span>
    </main>
  )
}
