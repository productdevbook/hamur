import { $, component$, useSignal } from "@qwik.dev/core"
import { Form, Time, useAction, useFetch, useForm } from "@hamur/adapter-qwik"
import { checkNote, updateNote } from "#server"

const Search = component$(() => {
  const request = useFetch("/check", { signal: AbortSignal.abort(), retry: 0 })
  return <p>{`Search: ${request.status}`}</p>
})

export default component$(() => {
  const instant = useSignal(Date.now())
  const heard = useSignal("")
  const editing = useSignal(false)
  const handler = editing.value ? $(updateNote) : $(checkNote)
  const save = useAction(handler, {
    initial: { note: "first" },
    onSuccess: $((value: { note: string }) => {
      heard.value += `saved ${value.note}, `
    }),
    onError: $((error: { status: number }) => {
      heard.value += `error ${error.status}, `
    }),
  })
  const form = useForm(handler)
  return (
    <main>
      <h1>Check page</h1>
      <button
        onClick$={() => {
          editing.value = !editing.value
        }}
      >
        {editing.value ? "Create" : "Edit"}
      </button>
      <p>
        <Time id="clock" datetime={instant.value} relative={editing.value} relativeInterval={100} locale="en" />
      </p>
      {editing.value && <Search />}
      <p>{`State: ${save.state?.note} ${save.failure?.status ?? "-"} ${save.error?.status ?? "-"}`}</p>
      <p>{save.pending ? "Action: running" : "Action: idle"}</p>
      <p>{form.pending ? "Form: running" : "Form: idle"}</p>
      <p>{`Heard: ${heard.value}`}</p>
      <Form id="check-form" action={editing.value ? updateNote : checkNote}>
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
