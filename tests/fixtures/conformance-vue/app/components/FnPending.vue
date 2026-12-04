<script setup lang="ts">
import { useFormStatus } from "@hamur/adapter-vue"

const status = useFormStatus()
</script>

<template>
  <p>Function form pending: {{ status.pending }}</p>
</template>
