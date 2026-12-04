import { useAction, useAsyncData } from "@hamur/adapter-html"
import { can } from "hamur/app"
import { k81Read, k81Toggle } from "#server"

export default function K81(): string {
  const note = useAsyncData(k81Read).data ?? "none"
  const toggle = useAction(k81Toggle)
  const rename = can("update", { type: "Document", id: "k81" })
    ? '<p><button type="button">K81 Rename</button></p>'
    : ""
  return `<main><h1>K81</h1><p>K81 note: ${note}</p><p>K81 locked: ${toggle.state ?? "none"}</p>${rename}<p><button type="button" data-k81>K81 Toggle lock</button></p></main>`
}
