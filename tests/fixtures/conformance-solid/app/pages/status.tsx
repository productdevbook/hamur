import { Form, useData } from "@hamur/adapter-solid"
import { actionStatus } from "#server"
import SubmitButton from "../components/SubmitButton"

export default function StatusPage() {
  const data = useData<{ saved: number }>()
  return (
    <main>
      <h1>Status</h1>
      <p>{`Saved: ${data().saved}`}</p>
      <Form action={actionStatus}>
        <input name="title" value="x" />
        <SubmitButton />
      </Form>
    </main>
  )
}
