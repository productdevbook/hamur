import { Link, useHead } from "@hamur/adapter-preact"

export default function About() {
  useHead({ title: "About" })
  return (
    <main>
      <h1>About</h1>
      <p>
        Edit <code>app/pages/about.tsx</code> and save to see this page change.
      </p>
      <Link to="/">Home</Link>
    </main>
  )
}
