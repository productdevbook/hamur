import { useHead } from "@hamur/adapter-html"

export default function About(): string {
  useHead({ title: "About" })
  return `<main>
  <h1 id="about-title">About</h1>
</main>`
}
