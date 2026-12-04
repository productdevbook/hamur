import { Link } from "@hamur/adapter-html"

export default function Home(): string {
  return `<main><h1>Remount</h1><nav>${Link({ to: "/u/1", children: "Plain 1" })}${Link({ to: "/u/2", children: "Plain 2" })}${Link({ to: "/k/1", children: "Keyed 1" })}${Link({ to: "/k/2", children: "Keyed 2" })}${Link({ to: "/t/a", children: "Template a" })}${Link({ to: "/t/b", children: "Template b" })}</nav></main>`
}
