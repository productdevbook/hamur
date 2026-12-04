import { Form, useAction, useFormStatus } from "@hamur/adapter-react"
import { addNote } from "#server"

function AddButton() {
  const { pending } = useFormStatus()
  return <button disabled={pending}>Add</button>
}

export default function Notes() {
  const add = useAction(addNote)
  return (
    <Form action={addNote} reset>
      <input name="text" />
      <AddButton />
      {add.state ? <p>{`Added: ${add.state.text}`}</p> : null}
      {add.error ? <p role="alert">{add.error.message}</p> : null}
    </Form>
  )
}
