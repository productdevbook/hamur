import { Link } from "@hamur/adapter-react"
import { useScripts } from "@hamur/scripts/react"

export default function Home() {
  const { support, chat } = useScripts()
  return (
    <main>
      <h1>Globals</h1>
      <p>{`support: ${support?.status ?? "none"}`}</p>
      <p>{`chat: ${chat?.status ?? "none"}`}</p>
      <Link to="/about">About</Link>
    </main>
  )
}
