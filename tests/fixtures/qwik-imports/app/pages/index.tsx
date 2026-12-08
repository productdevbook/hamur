import { component$, useSignal, useTask$ } from "@qwik.dev/core"
import { fromApp } from "#app/utils/label"
import { fromShared } from "#shared/greeting"
import { Dotted } from "#app/components/v1..v2/Dotted"

export default component$(() => {
  const clicked = useSignal("none")
  const tracked = useSignal("none")
  useTask$(({ track }) => {
    if (track(() => clicked.value) === "none") return
    tracked.value = `${fromApp("task")} ${fromShared("task")}`
  })
  return (
    <main>
      <h1>Imports</h1>
      <p id="body">
        Body: {fromApp("body")}, {fromShared("body")}
      </p>
      <button type="button" id="click" onClick$={() => (clicked.value = `${fromApp("click")}, ${fromShared("click")}`)}>
        Click: {clicked.value}
      </button>
      <p id="task">Task: {tracked.value}</p>
      <Dotted />
    </main>
  )
})
