<script setup lang="ts">
import { Link } from "@hamur/adapter-vue"
import { useI18n } from "@hamur/i18n/vue"

const { t, d, switchLocalePath } = useI18n()
</script>

<template>
  <main>
    <h1>{{ t("title") }}</h1>
    <p>{{ t("hello", { name: "Ada" }) }}</p>
    <p>{{ t("items", { count: 3 }) }}</p>
    <p>{{ t("date") }}: {{ d(Date.UTC(2026, 0, 2, 23, 30), { dateStyle: "medium" }) }}</p>
    <nav><Link :to="switchLocalePath('en')">English</Link> <Link :to="switchLocalePath('fr')">Français</Link></nav>
  </main>
</template>
