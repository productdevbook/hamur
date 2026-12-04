import { useApp } from "@hamur/adapter-html"
import { useScript, useScriptTriggerConsent } from "@hamur/scripts/html"
import { readChoice, saveChoice } from "../consent-choice.ts"

export default function ConsentBanner(): string {
  const consent = useScriptTriggerConsent()
  useScript("https://cdn.example.com/analytics.js", { trigger: consent.for("analytics") })
  if (typeof document !== "undefined") {
    const choice = readChoice()
    if (choice === "yes") consent.accept()
    const listener = new AbortController()
    useApp().hooks.hookOnce("page:start", () => listener.abort())
    document.addEventListener(
      "click",
      (event) => {
        const answer = (event.target as Element).closest<HTMLElement>("[data-consent]")?.dataset.consent
        if (answer !== "yes" && answer !== "no") return
        saveChoice(answer)
        if (answer === "yes") consent.accept()
        document.querySelector("[data-banner]")?.remove()
      },
      { signal: listener.signal },
    )
    if (choice !== undefined) return ""
  }
  return `<div data-banner role="dialog" aria-label="Cookies"><p>We use analytics cookies.</p><button type="button" data-consent="yes">Accept</button><button type="button" data-consent="no">Decline</button></div>`
}
