import { Portal } from "@solidjs/web"

export default function TeleportPage() {
  return (
    <main>
      <h1>Teleport</h1>
      <Portal mount={document.getElementById("teleports")!}>
        <p id="m">x</p>
      </Portal>
    </main>
  )
}
