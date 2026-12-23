import { Form, useData, read } from "@hamur/adapter-solid"
import { actionStatus, loadStatus } from "#server"
import SubmitButton from "../components/SubmitButton"

export const reads = { status: read(loadStatus) }

export default function StatusPage() {
  const loaded = useData(reads)
  const data = () => loaded().status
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
