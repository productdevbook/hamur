import { Link, useData, useRoute } from "@hamur/adapter-html"

export default function Post(): string {
  const { params, path } = useRoute()
  const data = useData<{ title: string; at: number }>()
  return `<main>
  <h1>Post ${params.slug}</h1>
  <p>Route: ${path}</p>
  <p>Data: ${data.title} at ${data.at}</p>
  <nav>${Link({ to: "/", children: "Home" })}</nav>
</main>`
}
