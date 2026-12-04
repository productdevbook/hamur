import { Link, useHead } from "@hamur/adapter-react"

export default function Contact() {
  useHead({ title: "Contact" })
  return (
    <main>
      <h1>Contact</h1>
      <Link to="/">Home</Link>
    </main>
  )
}
