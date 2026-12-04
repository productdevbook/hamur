<script setup lang="ts">
import { useI18n } from "@hamur/i18n/vue"

defineProps<{ error: { status: number; message: string } }>()
const { t } = useI18n()
</script>

<template>
  <main>
    <h1>{{ error.status === 404 ? t("error.notFound") : t("error.failed") }}</h1>
    <p>Status: {{ error.status }}</p>
  </main>
</template>
