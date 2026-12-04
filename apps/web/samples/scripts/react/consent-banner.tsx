import { useEffect, useState } from "react"
import { useScript, useScriptTriggerConsent } from "@hamur/scripts/react"
import { readChoice, saveChoice } from "../consent-choice.ts"

export default function ConsentBanner() {
  const consent = useScriptTriggerConsent()
  const [asked, setAsked] = useState(true)
  useScript("https://cdn.example.com/analytics.js", { trigger: consent.for("analytics") })
  useScript("https://cdn.example.com/ads.js", { trigger: consent.for("marketing") })

  useEffect(() => {
    const choice = readChoice()
    if (choice === "yes") consent.accept()
    setAsked(choice !== undefined)
  }, [consent])

  if (asked) return null
  const answer = (choice: "yes" | "no") => {
    saveChoice(choice)
    if (choice === "yes") consent.accept()
    setAsked(true)
  }
  return (
    <div role="dialog" aria-label="Cookies">
      <p>We use analytics and advertising cookies.</p>
      <button type="button" onClick={() => answer("yes")}>
        Accept
      </button>
      <button type="button" onClick={() => answer("no")}>
        Decline
      </button>
    </div>
  )
}
