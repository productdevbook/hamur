import { Link, read, useData } from "@hamur/adapter-html"

function greet() {
  return { greeting: "Hello from the read" }
}

export const reads = { about: read(greet) }

export default function About(): string {
  const { about } = useData(reads)
  return `<main><h1>About</h1><p>${about.greeting}</p>${Link({ to: "/", children: "Home" })}</main>`
}
