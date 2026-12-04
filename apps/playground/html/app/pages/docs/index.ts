import { Link, useData } from "@hamur/adapter-html"

export default function Docs(): string {
  const { pages } = useData<{ pages: Array<{ title: string; path: string }> }>()
  return `<main>
  <h1>Content</h1>
  <ul>${pages.map((page) => `<li>${Link({ to: page.path, children: page.title })}</li>`).join("")}</ul>
</main>`
}
