import { $, component$ } from "@qwik.dev/core"
import { Form, useAction } from "@hamur/adapter-qwik"
import { k76Save } from "#server"

export default component$(() => {
  const save = useAction($(k76Save))
  const failure = save.failure as { status: number; data: { error: string } } | undefined
  return (
    <main>
      <h1>K76</h1>
      <p>{`Failure: ${failure ? `${failure.status} ${failure.data.error}` : "none"}`}</p>
      <p>{`Result: ${save.state ?? "none"}`}</p>
      <Form action={k76Save}>
        <input name="name" value="" />
        <button>Save</button>
      </Form>
    </main>
  )
})
