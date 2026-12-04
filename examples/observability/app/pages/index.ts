import { useHead } from "@hamur/adapter-html"

export default function Home(): string {
  useHead({ title: "Home" })
  return `<main>
  <h1>observability</h1>
  <p>Every request is a trace sent over OTLP.</p>
</main>`
}
