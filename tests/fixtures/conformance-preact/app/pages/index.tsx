import { Link, useHead } from "@hamur/adapter-preact"

export default function Page() {
  useHead({ title: "Home" })
  return (
    <main>
      <h1>Home</h1>
      <Link to="/">Home</Link>
      <Link to="/about">About</Link>
      <Link to="/?view=a">View a</Link>
      <Link to="/?view=b">View b</Link>
      <Link to="/client-error">Client error</Link>
    </main>
  )
}
