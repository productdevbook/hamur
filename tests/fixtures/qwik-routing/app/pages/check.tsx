import { $, component$, useSignal } from "@qwik.dev/core"
import { Form, useAction, useForm } from "@hamur/adapter-qwik"
import { checkNote } from "#server"

export default component$(() => {
  const heard = useSignal("")
  const save = useAction($(checkNote), {
    initial: { note: "first" },
    onSuccess: $((value: { note: string }) => {
      heard.value += `saved ${value.note}, `
    }),
    onError: $((error: { status: number }) => {
      heard.value += `error ${error.status}, `
    }),
  })
  const form = useForm($(checkNote))
  return (
    <main>
      <h1>Check page</h1>
      <p>{`State: ${save.state?.note} ${save.failure?.status ?? "-"} ${save.error?.status ?? "-"}`}</p>
      <p>{save.pending ? "Action: running" : "Action: idle"}</p>
      <p>{form.pending ? "Form: running" : "Form: idle"}</p>
      <p>{`Heard: ${heard.value}`}</p>
      <Form id="check-form" action={checkNote}>
        <input id="check-note" {...form.fields.note.as("text")} />
        {form.fields.note.issues().map((issue) => (
          <p key={issue.message}>{`Note: ${issue.message}`}</p>
        ))}
        <button>Send</button>
      </Form>
      <button type="button" onClick$={() => save.run({ note: "good" })}>
        Good
      </button>
      <button type="button" onClick$={() => save.run({ note: "a" })}>
        Short
      </button>
      <button type="button" onClick$={() => save.run({ note: "broken" }).catch(() => {})}>
        Break
      </button>
      <button type="button" onClick$={() => save.reset()}>
        Reset
      </button>
    </main>
  )
})
