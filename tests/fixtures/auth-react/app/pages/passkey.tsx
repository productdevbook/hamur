import { useState } from "react"
import { useUserSession, useWebAuthn } from "@hamur/auth/react"

export default function Passkey() {
  const passkey = useWebAuthn({ registerEndpoint: "/passkey/register", authenticateEndpoint: "/passkey/login" })
  const session = useUserSession()
  const [status, setStatus] = useState("Idle")
  const run = async (call: () => Promise<unknown>) => {
    try {
      await call()
      await session.fetch()
      setStatus("Done")
    } catch (error) {
      setStatus(`Failed: ${(error as Error).message}`)
    }
  }
  return (
    <main>
      <h1>Passkey</h1>
      <p>{passkey.isSupported ? "Supported" : "Unsupported"}</p>
      <p>{session.loggedIn ? `Welcome ${session.user?.name}` : "Logged out"}</p>
      <p>{status}</p>
      <button type="button" onClick={() => void run(() => passkey.register({ userName: "ada", displayName: "Ada" }))}>
        Register passkey
      </button>
      <button type="button" onClick={() => void run(() => passkey.authenticate())}>
        Sign in with passkey
      </button>
      <button type="button" onClick={() => void session.clear()}>
        Log out
      </button>
    </main>
  )
}
