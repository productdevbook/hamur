import { useState } from "@hamur/adapter-react"
import { sessionState } from "./state.ts"

export function SessionBadge() {
  const [session, setSession] = useState(sessionState)
  return <button onClick={() => setSession({ name: "Ada" })}>{session?.name ?? "Sign in"}</button>
}
