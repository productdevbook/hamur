<script setup lang="ts">
import { useRoute } from "@hamur/adapter-vue"

defineProps<{ error: { status: number; message: string } }>()

const route = useRoute()
</script>

<template>
  <main>
    <h1>Conformance error page</h1>
    <p>{{ error.status }} {{ error.message }}</p>
    <p>Route status: {{ route.status }} mode: {{ route.renderMode }} error: {{ route.error?.status ?? "none" }}</p>
  </main>
</template>
