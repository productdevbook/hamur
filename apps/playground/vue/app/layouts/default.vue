<script setup lang="ts">
import { ref } from "vue"
import { useHead } from "@hamur/adapter-vue"

useHead({ title: "Layout" })
const count = ref(0)
</script>

<template>
  <div>
    <header>
      <button type="button" @click="count++">Layout count {{ count }}</button>
    </header>
    <slot />
  </div>
</template>
