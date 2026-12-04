<script setup lang="ts">
import { ref } from "vue"

const count = ref(0)
</script>

<template>
  <section>
    <button type="button" id="layout-count" @click="count++">Layout count {{ count }}</button>
    <slot />
  </section>
</template>
