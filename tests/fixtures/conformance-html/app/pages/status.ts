import { Form, useData } from "@hamur/adapter-html"
import { actionStatus } from "#server"

export default function StatusPage(): string {
  const { saved } = useData<{ saved: number }>()
  return `<main><h1>Status</h1><p>Saved: ${saved}</p>${Form({ action: actionStatus }, '<input name="title" value="x"><button>Save</button>')}</main>`
}
