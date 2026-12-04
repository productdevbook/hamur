<script lang="ts">
export const propsSchema = {
  "~standard": {
    version: 1,
    vendor: "fixture",
    validate: (value: unknown) =>
      typeof (value as { who?: unknown }).who === "string"
        ? { value }
        : { issues: [{ message: "who must be a string", path: ["who"] }] },
  },
}
</script>

<script setup lang="ts">
defineProps<{ who: string }>()
</script>

<template>
  <p id="greeting">Hello {{ who }}</p>
</template>
