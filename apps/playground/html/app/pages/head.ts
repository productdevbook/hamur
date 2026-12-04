import { Link, useHead } from "@hamur/adapter-html"

export default function Head(): string {
  useHead({ title: "Head page" })
  return `<main>
  <h1>Head</h1>
  <p>The tab title is "Head page · Hamur HTML": the page wins over the layout's "Layout".</p>
  <nav>${Link({ to: "/", children: "Home" })}</nav>
</main>`
}
