import { component$ } from "@qwik.dev/core"
import type { QRL } from "@qwik.dev/core"
import type { ErrorPageProps } from "hamur/app"

export default component$((props: { error: ErrorPageProps; clearError: QRL<() => void> }) => (
  <main>
    <h1 id="app-error">App error page {props.error.status}</h1>
    <button type="button" id="app-clear" onClick$={() => props.clearError()}>
      Retry
    </button>
  </main>
))
