import { useState } from "@hamur/adapter-solid"

export default function Page() {
  const [greeting] = useState("greeting", () => "server")
  return (
    <main>
      <h1>State: {greeting()}</h1>
    </main>
  )
}
