<script setup lang="ts">
import { useFormStatus } from "@hamur/adapter-vue"

const status = useFormStatus()
</script>

<template>
  <button :disabled="status.pending">Save</button>
  <p>Form pending: {{ status.pending }}</p>
  <p>Form action: {{ status.action ?? "none" }}</p>
</template>
