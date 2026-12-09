import { component$ } from "@qwik.dev/core"
import { Form, useData, useNavigation, useRouter } from "@hamur/adapter-qwik"
import { saveForm } from "#server"

export default component$(() => {
  const data = useData<{ loads: number }>()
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
