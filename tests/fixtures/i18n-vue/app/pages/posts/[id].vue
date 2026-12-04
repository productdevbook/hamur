<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import { useI18n } from "@hamur/i18n/vue"

const { t } = useI18n()
const data = useData<{ id: string; greeting: string }>()
</script>

<template>
  <main>
    <h1>{{ t("posts.title") }}</h1>
    <p>Post {{ data.id }}</p>
    <p>Loader: {{ data.greeting }}</p>
  </main>
</template>
