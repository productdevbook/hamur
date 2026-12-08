import { component$, useSignal } from "@qwik.dev/core"
import type { Signal } from "@qwik.dev/core"
import { reexported } from "#app/utils/reexport"

export default component$(() => {
  const text: Signal<string> = useSignal("none")
  return (
    <main>
      <h1>Rest</h1>
      <button
        type="button"
        id="rest"
        onClick$={async () => {
          const { fromShared } = await import("#shared/greeting")
          text.value = `${reexported("dyn")} ${fromShared("dyn")}`
        }}
      >
        Rest: {text.value}
      </button>
    </main>
  )
})
