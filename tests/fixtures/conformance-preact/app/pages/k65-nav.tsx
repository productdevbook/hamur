import { Link, useHead } from "@hamur/adapter-preact"

export default function K65Nav() {
  useHead({ title: "K65 nav" })
  return (
    <main>
      <h1>K65 nav</h1>
      <p>
        <Link to="/about">K65 go about</Link>
      </p>
      <p>
        <Link to="/k65-nav#k65-target">K65 go target</Link>
      </p>
      <p id="k65-target">K65 target text</p>
    </main>
  )
}
