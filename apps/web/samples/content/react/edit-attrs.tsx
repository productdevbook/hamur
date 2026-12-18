import { editAttrs } from "@hamur/content/react"

export function Title({ entry }: { entry: { collection: string; id: string; title: string } }) {
  return <h1 {...editAttrs(entry, "title")}>{entry.title}</h1>
}
