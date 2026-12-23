import { $, component$, useComputed$ } from "@qwik.dev/core"
import { Form, useAction, useData, useNavigation, useRouter, read } from "@hamur/adapter-qwik"
import { saveForm, loadForm } from "#server"

export const reads = { form: read(loadForm) }

interface Result {
  errors?: { title?: string }
  saved?: string
}

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.form)
  const save = useAction($(saveForm))
  const shown = (save.failure?.data ?? save.state) as Result | undefined
  const navigation = useNavigation()
  const router = useRouter()
  return (
    <main>
      <h1>Form</h1>
      <p>{`Loads: ${data.value.loads}`}</p>
      <Form action={saveForm}>
        <input name="title" />
        <button>Save</button>
      </Form>
      {shown?.errors?.title ? <p>{`Error: ${shown.errors.title}`}</p> : null}
      {shown?.saved ? <p>{`Saved: ${shown.saved}`}</p> : null}
      <p>{`Revalidation: ${navigation.revalidation ?? "idle"}`}</p>
      <button type="button" onClick$={() => router.refresh()}>
        Reload
      </button>
    </main>
  )
})
