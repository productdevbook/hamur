import { Form, useAction, useData, useForm, useNavigation } from "@hamur/adapter-html"
import { saveForm } from "#server"

interface Result {
  errors?: { title?: string }
  saved?: string
}

export default function FormPage(): string {
  const { loads } = useData<{ loads: number }>()
  const save = useAction(saveForm)
  const form = useForm(saveForm)
  const result = (save.failure?.data ?? save.state) as Result | undefined
  const navigation = useNavigation()
  const saving = form.pending ? "<p>Saving…</p>" : ""
  const error = result?.errors?.title ? `<p>Error: ${result.errors.title}</p>` : ""
  const saved = result?.saved ? `<p>Saved: ${result.saved}</p>` : ""
  return `<main><h1>Form</h1><p>Loads: ${loads}</p>${Form({ action: saveForm }, '<input name="title"><button>Save</button>')}${saving}${error}${saved}<p>Revalidation: ${navigation.revalidation ?? "idle"}</p></main>`
}
