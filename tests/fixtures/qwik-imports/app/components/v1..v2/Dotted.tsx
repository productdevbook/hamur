import { component$, useSignal, useTask$ } from "@qwik.dev/core"
import { fromApp } from "#app/utils/label"
import { fromShared } from "#shared/greeting"

export const Dotted = component$(() => {
  const clicked = useSignal("none")
  const tracked = useSignal("none")
  useTask$(({ track }) => {
    if (track(() => clicked.value) === "none") return
    tracked.value = `${fromApp("task")} ${fromShared("task")}`
  })
  return (
    <section>
      <p id="dotted-body">Dotted body</p>
      <button
        type="button"
        id="dotted-click"
        onClick$={() => (clicked.value = `${fromApp("click")}, ${fromShared("click")}`)}
      >
        Dotted click: {clicked.value}
      </button>
      <p id="dotted-task">Dotted task: {tracked.value}</p>
    </section>
  )
})
