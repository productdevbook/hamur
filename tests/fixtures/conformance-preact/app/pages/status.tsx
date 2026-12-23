import { Form, useData, read } from "@hamur/adapter-preact"
import { actionStatus, loadStatus } from "#server"
import SubmitButton from "../components/SubmitButton"

export const reads = { status: read(loadStatus) }

export default function StatusPage() {
  const {
    status: { saved },
  } = useData(reads)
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
