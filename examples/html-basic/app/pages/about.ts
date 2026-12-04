import { Link, useHead } from "@hamur/adapter-html"

export default function About(): string {
  useHead({ title: "About" })
  return `<main>
  <h1>About</h1>
  <p>Edit <code>app/pages/about.ts</code> and save to see this page change.</p>
  ${Link({ to: "/", children: "Home" })}
</main>`
}
