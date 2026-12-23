import { Form, useAction, useData, useForm, useNavigation, useRouter, read } from "@hamur/adapter-solid"
import { saveForm, loadForm } from "#server"

export const reads = { form: read(loadForm) }

interface Result {
  errors?: { title?: string }
  saved?: string
}

export default function FormPage() {
  const loaded = useData(reads)
  const data = () => loaded().form
  const save = useAction(saveForm)
  const saving = useForm(saveForm)
  const navigation = useNavigation()
  const router = useRouter()
  const shown = () => (save.failure()?.data ?? save.state()) as Result | undefined
  return (
    <main>
      <h1>Form</h1>
      <p>{`Loads: ${data().loads}`}</p>
      <Form action={saveForm}>
        <input name="title" />
        <button>Save</button>
      </Form>
      {saving.pending() ? <p>Saving…</p> : null}
      {save.pending() ? <p>Action pending</p> : null}
      {shown()?.errors?.title ? <p>{`Error: ${shown()!.errors!.title}`}</p> : null}
      {shown()?.saved ? <p>{`Saved: ${shown()!.saved}`}</p> : null}
      <p>{`Revalidation: ${navigation().revalidation ?? "idle"}`}</p>
      <button type="button" onClick={() => void router.refresh()}>
        Reload
      </button>
    </main>
  )
}
