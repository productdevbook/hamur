import { Link, useState } from "@hamur/adapter-html"

export default function State(): string {
  const greeting = useState("greeting", () => "server")
  return `<main>
  <h1>State: ${greeting.value}</h1>
  <nav>${Link({ to: "/", children: "Home" })}</nav>
</main>`
}
