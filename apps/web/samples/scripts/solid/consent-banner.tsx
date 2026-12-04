import { Show, createSignal, onSettled } from "solid-js"
import { useScript, useScriptTriggerConsent } from "@hamur/scripts/solid"
import { readChoice, saveChoice } from "../consent-choice.ts"

export default function ConsentBanner() {
  const consent = useScriptTriggerConsent()
  const [asked, setAsked] = createSignal(true)
  useScript("https://cdn.example.com/analytics.js", { trigger: consent.for("analytics") })

  onSettled(() => {
    const choice = readChoice()
    if (choice === "yes") consent.accept()
    setAsked(choice !== undefined)
  })

  const answer = (choice: "yes" | "no") => {
    saveChoice(choice)
    if (choice === "yes") consent.accept()
    setAsked(true)
  }
  return (
    <Show when={!asked()}>
      <div role="dialog" aria-label="Cookies">
        <p>We use analytics cookies.</p>
        <button type="button" onClick={() => answer("yes")}>
          Accept
        </button>
        <button type="button" onClick={() => answer("no")}>
          Decline
        </button>
      </div>
    </Show>
  )
}
