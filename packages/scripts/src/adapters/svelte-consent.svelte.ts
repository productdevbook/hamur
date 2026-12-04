import { useApp } from "@hamur/adapter-svelte"
import { consentOf, followConsent, readConsent } from "../runtime/consent.ts"
import type { ScriptConsent, ScriptTriggerConsentOptions } from "../types.ts"

/** The app's one consent object, a trigger resolved by `accept()`; `consent` is the stored choice, a getter or a promise. On the server nothing is granted. */
export function useScriptTriggerConsent({
  consent,
  postConsentTrigger,
}: ScriptTriggerConsentOptions<() => boolean> = {}): ScriptConsent {
  const object = consentOf(useApp(), postConsentTrigger)
  if (typeof document === "undefined" || consent === undefined) return object
  if (typeof consent === "function") {
    const follow = followConsent(object)
    $effect(() => follow(consent()))
  } else readConsent(object, consent)
  return object
}
