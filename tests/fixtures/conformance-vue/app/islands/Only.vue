<script setup lang="ts">
import { ref } from "vue"

const count = ref(0)
</script>

<template>
  <button type="button" id="k70-only" @click="count++">{{ `K70 only ${count}` }}</button>
</template>
