import { Form, useData } from "@hamur/adapter-preact"
import { actionStatus } from "#server"
import SubmitButton from "../components/SubmitButton"

export default function StatusPage() {
  const { saved } = useData<{ saved: number }>()
  return (
    <main>
      <h1>Status</h1>
      <p>{`Saved: ${saved}`}</p>
      <Form action={actionStatus}>
        <input name="title" defaultValue="x" />
        <SubmitButton />
      </Form>
    </main>
  )
}
