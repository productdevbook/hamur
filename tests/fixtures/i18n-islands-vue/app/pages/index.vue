<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import { useI18n } from "@hamur/i18n/vue"
import Greeting from "../islands/Greeting.vue"

const { t } = useI18n()
</script>

<template>
  <main>
    <h1>{{ t("page.title") }}</h1>
    <p>{{ t("page.intro") }}</p>
    <Island :component="Greeting" />
  </main>
</template>
