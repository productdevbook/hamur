import { useHead, useRoute } from "@hamur/adapter-html"

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Home(): string {
  const route = useRoute()
  useHead({ title: "Home" })
  return `<main>
  <h1>My app</h1>
  <p>Route: ${escape(route.path)}</p>
</main>`
}
