import { component$, useConstant } from "@qwik.dev/core"
import type { QRL } from "@qwik.dev/core"
import { useState } from "@hamur/adapter-qwik"

export default component$((props: { clearError: QRL<() => void> }) => {
  const broken = useState("retry-broken", () => false)
  const token = useConstant(() => Math.random().toString(36).slice(2))
  return (
    <section>
      <h2 id="retry-boundary">Retry boundary</h2>
      <p id="retry-token">Token: {token}</p>
      <button
        type="button"
        id="retry-mend"
        onClick$={async () => {
          broken.value = false
          await props.clearError()
        }}
      >
        Mend and retry
      </button>
      <button type="button" id="retry-again" onClick$={() => props.clearError()}>
        Retry unmended
      </button>
    </section>
  )
})
