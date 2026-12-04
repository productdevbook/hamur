<script lang="ts">
  import { useScript } from "../svelte-script.ts"
  import { useScriptTriggerConsent } from "../svelte-consent.svelte.ts"
  import { consentSeen } from "./support.ts"

  const consent = useScriptTriggerConsent({ consent: () => true })
  consentSeen.push(consent, useScriptTriggerConsent({ consent: Promise.resolve(true) }))
  useScript("/c.js", { trigger: consent })
  useScript("/a.js", { trigger: consent.for("analytics") })
</script>

<main><p>gated</p></main>
