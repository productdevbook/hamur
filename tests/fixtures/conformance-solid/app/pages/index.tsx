import { Link, useHead } from "@hamur/adapter-solid"

export default function Page() {
  useHead({ title: "Home", titleTemplate: "%s · Conformance" })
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
