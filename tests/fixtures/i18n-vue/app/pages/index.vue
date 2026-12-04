<script setup lang="ts">
import { h } from "vue"
import { useI18n } from "@hamur/i18n/vue"
import { countRender } from "../count.ts"

const { t, d } = useI18n()
countRender()
const Bold = () => t.rich("home.bold", { name: "Ada" }, { b: (chunks) => [h("b", chunks)] })
</script>

<template>
  <main>
    <h1>{{ t("home.title") }}</h1>
    <p>{{ t("date.label") }}: {{ d(Date.UTC(2026, 0, 2, 23, 30), { dateStyle: "medium", timeStyle: "short" }) }}</p>
    <p><Bold /></p>
  </main>
</template>
