import { component$ } from "@qwik.dev/core"
import type { QRL } from "@qwik.dev/core"
import type { ErrorPageProps } from "hamur/app"

export default component$((props: { error: ErrorPageProps; clearError: QRL<() => void> }) => (
  <main>
    <h1 id="not-found">Not-found page {props.error.status}</h1>
    <button type="button" id="not-found-clear" onClick$={() => props.clearError()}>
      Retry
    </button>
  </main>
))
