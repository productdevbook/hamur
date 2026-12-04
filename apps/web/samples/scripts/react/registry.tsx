import { useScriptGoogleAnalytics, useScriptPlausibleAnalytics } from "@hamur/scripts/react"

export default function Signup() {
  const { proxy } = useScriptGoogleAnalytics({ id: "G-ABCDEF1234" })
  useScriptPlausibleAnalytics({ domain: "example.com" })
  return (
    <button type="button" onClick={() => proxy.gtag("event", "sign_up")}>
      Sign up
    </button>
  )
}
