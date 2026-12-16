import { useHead } from "@hamur/adapter-html"

export default function About(): string {
  useHead({ title: "About" })
  return `<main>
  <h1>About Acme</h1>
  <p>A page of the web app only.</p>
</main>`
}
