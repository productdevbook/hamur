import { useState } from "react"
import { useUserSession, useWebAuthn } from "@hamur/auth/react"

export default function Passkey() {
  const passkey = useWebAuthn({
    registerEndpoint: "/auth/passkey/register",
    authenticateEndpoint: "/auth/passkey/login",
  })
  const session = useUserSession()
  const [status, setStatus] = useState("")

  async function run(call: () => Promise<unknown>) {
    try {
      await call()
      await session.fetch()
      setStatus("Done")
    } catch (error) {
      setStatus(`Failed: ${(error as Error).message}`)
    }
  }

  if (!passkey.isSupported) return <p>This browser cannot use passkeys.</p>
  return (
    <main>
      <h1>Passkeys</h1>
      <button type="button" onClick={() => void run(() => passkey.authenticate())}>
        Sign in with a passkey
      </button>
      <button
        type="button"
        onClick={() => void run(() => passkey.register({ userName: session.user?.name ?? "ada", displayName: "Ada" }))}
      >
        Add a passkey
      </button>
      <p>{status}</p>
    </main>
  )
}
