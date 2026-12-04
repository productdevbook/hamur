<script setup lang="ts">
import { useI18n } from "@hamur/i18n/vue"
import { countRender } from "../count.ts"

const { t, d } = useI18n()
countRender()
</script>

<template>
  <main>
    <h1>{{ t("about.title") }}</h1>
    <p>{{ t("date.label") }}: {{ d(Date.UTC(2026, 0, 2, 23, 30), { dateStyle: "medium", timeStyle: "short" }) }}</p>
  </main>
</template>
