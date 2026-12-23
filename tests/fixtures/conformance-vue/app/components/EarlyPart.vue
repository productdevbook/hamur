<script setup lang="ts">
import { ref } from "vue"

const taps = ref(0)
</script>

<template>
  <button id="part" type="button" data-early="lazy-part" @click="taps++">part: {{ taps }}</button>
</template>
