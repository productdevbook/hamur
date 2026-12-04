import { Link } from "@hamur/adapter-html"
import "../assets/about.css"

export default function About(): string {
  return `<h1>About</h1><p class="pattern"></p>${Link({ to: "/", children: "Home" })}`
}
