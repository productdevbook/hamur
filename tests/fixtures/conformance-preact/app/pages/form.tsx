import { Form, useAction, useData, useForm, useNavigation, useRouter, read } from "@hamur/adapter-preact"
import { saveForm, loadForm } from "#server"

export const reads = { form: read(loadForm) }

interface Result {
  errors?: { title?: string }
  saved?: string
}

export default function FormPage() {
  const {
    form: { loads },
  } = useData(reads)
  const save = useAction(saveForm)
  const saving = useForm(saveForm)
  const result = (save.failure?.data ?? save.state) as Result | undefined
  const navigation = useNavigation()
  const router = useRouter()
  return (
    <main>
      <h1>Form</h1>
      <p>{`Loads: ${loads}`}</p>
      <Form action={saveForm}>
        <input name="title" />
        <button>Save</button>
      </Form>
      {saving.pending ? <p>Saving…</p> : null}
      {save.pending ? <p>Action pending</p> : null}
      {result?.errors?.title ? <p>{`Error: ${result.errors.title}`}</p> : null}
      {result?.saved ? <p>{`Saved: ${result.saved}`}</p> : null}
      <p>{`Revalidation: ${navigation.revalidation ?? "idle"}`}</p>
      <button type="button" onClick={() => void router.refresh()}>
        Reload
      </button>
    </main>
  )
}
