import { component$ } from "@qwik.dev/core"
import type { QRL } from "@qwik.dev/core"
import { useError } from "@hamur/adapter-qwik"

export default component$((props: { clearError: QRL<() => void> }) => {
  const error = useError()
  return (
    <div>
      <h2>{`K61 dash boundary ${error.value?.status}`}</h2>
      <button type="button" onClick$={() => props.clearError()}>
        K61 retry
      </button>
    </div>
  )
})
