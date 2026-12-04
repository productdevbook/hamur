import { Link, useHead } from "@hamur/adapter-react"

export default function Head() {
  useHead({ title: "Head page" })
  return (
    <main>
      <h1>Head</h1>
      <p>The tab title is "Head page · Hamur React": the page wins over the layout's "Layout".</p>
      <nav>
        <Link to="/">Home</Link>
      </nav>
    </main>
  )
}
