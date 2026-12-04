import { Link, useState } from "@hamur/adapter-solid"

export default function State() {
  const [greeting, setGreeting] = useState("greeting", () => "server")
  return (
    <main>
      <h1>State: {greeting()}</h1>
      <button type="button" onClick={() => setGreeting("client")}>
        Set client
      </button>
      <nav>
        <Link to="/">Home</Link>
      </nav>
    </main>
  )
}
