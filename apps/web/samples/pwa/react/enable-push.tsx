import { subscribePush } from "@hamur/pwa/client"
import { $fetch } from "hamur/app"
import { useState } from "react"

export default function EnablePush() {
  const [state, setState] = useState<"idle" | "on" | "refused">("idle")

  async function enable() {
    try {
      const subscription = await subscribePush(import.meta.env.VAPID_PUBLIC_KEY!)
      await $fetch("/api/push", { method: "POST", body: subscription })
      setState("on")
    } catch {
      setState("refused")
    }
  }

  if (state === "on") return <p role="status">Notifications are on.</p>
  return (
    <button onClick={() => void enable()}>
      {state === "refused" ? "Notifications are blocked" : "Turn on notifications"}
    </button>
  )
}
