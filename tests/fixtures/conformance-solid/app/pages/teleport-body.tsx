import { Portal } from "@solidjs/web"

export default function TeleportBodyPage() {
  return (
    <main>
      <h1>Teleport body</h1>
      <Portal>
        <p id="b">y</p>
      </Portal>
    </main>
  )
}
