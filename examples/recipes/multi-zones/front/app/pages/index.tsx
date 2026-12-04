import { Link } from "@hamur/adapter-react"

export default function Home() {
  return (
    <main>
      <h1>Front zone</h1>
      <Link to="/pricing">Pricing</Link>
      <Link external to="/docs/">
        Docs
      </Link>
    </main>
  )
}
