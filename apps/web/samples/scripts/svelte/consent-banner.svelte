<script lang="ts">
  import { onMount } from "svelte"
  import { useScript, useScriptTriggerConsent } from "@hamur/scripts/svelte"
  import { readChoice, saveChoice } from "../consent-choice.ts"

  const consent = useScriptTriggerConsent()
  let asked = $state(true)
  useScript("https://cdn.example.com/analytics.js", { trigger: consent.for("analytics") })

  onMount(() => {
    const choice = readChoice()
    if (choice === "yes") consent.accept()
    asked = choice !== undefined
  })

  function answer(choice: "yes" | "no") {
    saveChoice(choice)
    if (choice === "yes") consent.accept()
    asked = true
  }
</script>

{#if !asked}
  <div role="dialog" aria-label="Cookies">
    <p>We use analytics cookies.</p>
    <button type="button" onclick={() => answer("yes")}>Accept</button>
    <button type="button" onclick={() => answer("no")}>Decline</button>
  </div>
{/if}
