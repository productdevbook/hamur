import { Form, useAction, useData, useHead } from "@hamur/adapter-react"
import { renameContact } from "../../../server/index.ts"

export default function Contact() {
  const { contact } = useData<{ contact: { id: string; name: string } }>()
  const { failure, pending } = useAction(renameContact)
  useHead({ title: contact.name })
  return (
    <main>
      <h1>{contact.name}</h1>
      <Form action={renameContact}>
        <input type="hidden" name="id" value={contact.id} />
        <input name="name" defaultValue={contact.name} />
        <button disabled={pending}>Save</button>
        {failure ? <p role="alert">Enter a name</p> : null}
      </Form>
    </main>
  )
}
