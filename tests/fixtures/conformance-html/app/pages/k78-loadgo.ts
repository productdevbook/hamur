import { Link, useData } from "@hamur/adapter-html"

export default function K78Loadgo(): string {
  return `<main><h1>K78 load redirect page</h1><p>Data: ${JSON.stringify(useData())}</p><p>${Link({ to: "/k78", children: "K78 hub" })}</p></main>`
}
