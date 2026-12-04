import { Link, useHead } from "@hamur/adapter-html"
import { useGreeting } from "../composables/useGreeting.ts"

export default function Home(): string {
  useHead({ title: "Home" })
  return `<main>
  <h1>${useGreeting("Hamur")}</h1>
  ${Link({ to: "/about", children: "About" })}
</main>`
}
