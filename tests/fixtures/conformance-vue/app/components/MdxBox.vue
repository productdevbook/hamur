<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <div :data-mdx-box="label">
    <b>{{ label }}</b
    >: <slot />
  </div>
</template>
