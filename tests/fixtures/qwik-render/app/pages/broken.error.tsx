import { component$ } from "@qwik.dev/core"
import type { QRL } from "@qwik.dev/core"
import type { ErrorPageProps } from "hamur/app"

export default component$((props: { error: ErrorPageProps; clearError: QRL<() => void> }) => (
  <section>
    <h2 id="boundary">Broken boundary {props.error.status}</h2>
    <button type="button" id="boundary-clear" onClick$={() => props.clearError()}>
      Retry
    </button>
  </section>
))
