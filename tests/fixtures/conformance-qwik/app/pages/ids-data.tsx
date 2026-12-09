import { $, component$ } from "@qwik.dev/core"
import { useAsyncData, useId } from "@hamur/adapter-qwik"

const Field = component$((props: { label: string }) => {
  const id = useId()
  return (
    <div>
      <label for={id}>{props.label}</label>
      <input id={id} />
    </div>
  )
})

const Shared = component$(() => {
  useAsyncData(
    "ids-data",
    $(async () => "Ada"),
  )
  return <Field label="Shared" />
})

export default component$(() => {
  const entry = useAsyncData(
    "ids-data",
    $(async () => "Ada"),
  )
  return (
    <main>
      <h1>Ids</h1>
      <p>{`Data: ${entry.data}`}</p>
      <Field label="Own" />
      <Shared />
    </main>
  )
})
