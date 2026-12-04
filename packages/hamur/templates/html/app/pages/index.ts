import { useHead, useRoute } from "@hamur/adapter-html"

export default function Home(): string {
  const route = useRoute()
  useHead({ title: "Home" })
  return `<main>
  <h1>{{name}}</h1>
  <p>Route: ${route.path}</p>
</main>`
}
