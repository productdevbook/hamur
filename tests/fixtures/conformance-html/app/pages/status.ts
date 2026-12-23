import { Form, useData, read } from "@hamur/adapter-html"
import { actionStatus, loadStatus } from "#server"

export const reads = { status: read(loadStatus) }

export default function StatusPage(): string {
  const {
    status: { saved },
  } = useData(reads)
  return `<main><h1>Status</h1><p>Saved: ${saved}</p>${Form({ action: actionStatus }, '<input name="title" value="x"><button>Save</button>')}</main>`
}
