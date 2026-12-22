import { component$, useComputed$ } from "@qwik.dev/core"
import { Form, useData, useNavigation, useRouter, read } from "@hamur/adapter-qwik"
import { saveForm, loadForm } from "#server"

export const reads = { form: read(loadForm) }

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.form)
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
      <p>{`Revalidation: ${navigation.revalidation ?? "idle"}`}</p>
      <button type="button" onClick$={() => router.refresh()}>
        Reload
      </button>
    </main>
  )
})
