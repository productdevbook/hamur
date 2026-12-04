import { useAsyncData } from "@hamur/adapter-html"
import { can } from "hamur/app"
import { readNote } from "#server"

export default function Home(): string {
  const { data } = useAsyncData(readNote)
  const hidden = can("update", { type: "Document", id: "note" }) ? "" : " hidden"
  return `<main><h1>Notes</h1><p>${data}</p><p><button type="button" id="rename"${hidden}>Rename</button></p><button type="button" id="lock">Toggle lock</button></main>`
}
