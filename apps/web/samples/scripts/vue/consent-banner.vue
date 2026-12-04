<script setup lang="ts">
import { onMounted, ref } from "vue"
import { useScript, useScriptTriggerConsent } from "@hamur/scripts/vue"
import { readChoice, saveChoice } from "../consent-choice.ts"

const consent = useScriptTriggerConsent()
const asked = ref(true)
useScript("https://cdn.example.com/analytics.js", { trigger: consent.for("analytics") })

onMounted(() => {
  const choice = readChoice()
  if (choice === "yes") consent.accept()
  asked.value = choice !== undefined
})

function answer(choice: "yes" | "no") {
  saveChoice(choice)
  if (choice === "yes") consent.accept()
  asked.value = true
}
</script>

<template>
  <div v-if="!asked" role="dialog" aria-label="Cookies">
    <p>We use analytics cookies.</p>
    <button type="button" @click="answer('yes')">Accept</button>
    <button type="button" @click="answer('no')">Decline</button>
  </div>
</template>
