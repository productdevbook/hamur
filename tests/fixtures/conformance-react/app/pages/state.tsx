import { useState } from "@hamur/adapter-react"

export default function State() {
  const [greeting] = useState("greeting", () => "server")
  return (
    <main>
      <h1>{`State: ${greeting}`}</h1>
    </main>
  )
}
