import { useId } from "@hamur/adapter-html"

export default function IdsPage(): string {
  const id = useId()
  const other = useId()
  return `<main><h1>Ids</h1><label for="${id}">Name</label><input id="${id}" /><label for="${other}">Email</label><input id="${other}" /></main>`
}
