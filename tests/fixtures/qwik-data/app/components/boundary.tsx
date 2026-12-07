import { component$ } from "@qwik.dev/core"
import type { QRL } from "@qwik.dev/core"
import { useError } from "@hamur/adapter-qwik"
import type { ErrorPageProps } from "hamur/app"

/** The route boundary every `<page>.error.tsx` of the fixture renders. */
export const Boundary = component$((props: { error: ErrorPageProps; clearError: QRL<() => void> }) => {
  const error = useError()
  return (
    <section>
      <h2 id="boundary">
        Boundary {props.error.status} at {props.error.url}
      </h2>
      <p id="use-error">useError: {error.value?.status ?? "none"}</p>
      <button type="button" id="boundary-clear" onClick$={() => props.clearError()}>
        Retry
      </button>
    </section>
  )
})
