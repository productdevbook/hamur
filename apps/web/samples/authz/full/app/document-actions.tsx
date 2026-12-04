import { useAsyncData } from "@hamur/adapter-react"
import { can } from "hamur/app"
import { getDocument } from "#server"

export function DocumentActions({ id }: { id: string }) {
  const { data: doc } = useAsyncData(getDocument, { id })
  if (!doc) return null
  const resource = { type: "Document", id } as const
  return (
    <>
      <h1>{doc.title}</h1>
      {can("update", resource) && <button>Rename</button>}
      {can("share", resource) && <button>Share</button>}
    </>
  )
}
