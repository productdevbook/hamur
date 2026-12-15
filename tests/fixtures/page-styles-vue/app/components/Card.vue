<script setup lang="ts">
import Badge from "./Badge.vue"
import "./card.css"

defineProps<{ id: string }>()
</script>

<template>
  <section :id="id" class="card">
    <h2 class="card-title">Card</h2>
    <Badge />
    <slot />
  </section>
</template>

<style scoped>
.card-title {
  text-indent: 13px;
}
</style>
