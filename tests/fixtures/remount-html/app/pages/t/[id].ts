import { Link, useRoute } from "@hamur/adapter-html"

export default function Page(): string {
  return `<main><h1>Template page ${useRoute().params.id}</h1><button type="button">Page count 0</button><nav>${Link({ to: "/u/1", children: "Plain 1" })}${Link({ to: "/u/2", children: "Plain 2" })}${Link({ to: "/k/1", children: "Keyed 1" })}${Link({ to: "/k/2", children: "Keyed 2" })}${Link({ to: "/t/a", children: "Template a" })}${Link({ to: "/t/b", children: "Template b" })}</nav></main>`
}
