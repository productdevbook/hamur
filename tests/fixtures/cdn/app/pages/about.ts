import { Link, useData } from "@hamur/adapter-html"

export default function About(): string {
  const { greeting } = useData<{ greeting: string }>()
  return `<main><h1>About</h1><p>${greeting}</p>${Link({ to: "/", children: "Home" })}</main>`
}
