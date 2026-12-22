import { Form, useAction, useData, useHead, param, read } from "@hamur/adapter-react"
import { renameContact, getContact } from "#server"

export const reads = { contact: read(getContact, { id: param("id") }) }

export default function Contact() {
  const { contact } = useData(reads)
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
