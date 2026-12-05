<script setup lang="ts">
import UButton from "@nuxt/ui/components/Button.vue"
import UCard from "@nuxt/ui/components/Card.vue"
import { useColorMode } from "../composables/useColorMode.ts"

const colorMode = useColorMode()
</script>

<template>
  <main class="mx-auto max-w-md p-8">
    <UCard>
      <template #header>Nuxt UI on Hamur</template>
      <UButton
        icon="i-lucide-sun-moon"
        label="Switch the color mode"
        @click="colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'"
      />
    </UCard>
  </main>
</template>
