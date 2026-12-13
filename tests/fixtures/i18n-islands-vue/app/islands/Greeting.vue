<script setup lang="ts">
import { ref } from "vue"
import { useApp } from "@hamur/adapter-vue"
import { useI18n } from "@hamur/i18n/vue"

const { t, locale } = useI18n()
const app = useApp() as unknown as { i18n: { setLocale(code: string): Promise<void> } }
const count = ref(0)
const switchLocale = () => void app.i18n.setLocale(locale.value.code === "en" ? "fr" : "en")
</script>

<template>
  <section>
    <p id="greeting">{{ t("island.greeting") }}</p>
    <button type="button" id="count" @click="count++">{{ t("island.clicks", { count }) }}</button>
    <button type="button" id="switch" @click="switchLocale">{{ t("island.switch") }}</button>
  </section>
</template>
