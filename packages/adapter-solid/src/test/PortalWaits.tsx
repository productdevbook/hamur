import { Portal } from "@solidjs/web"
import { createMemo } from "solid-js"

function Slow() {
  const value = createMemo(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
    return "late"
  })
  return <p>{value()}</p>
}

export default function PortalWaits() {
  return (
    <main>
      <Portal>
        <Slow />
      </Portal>
    </main>
  )
}
