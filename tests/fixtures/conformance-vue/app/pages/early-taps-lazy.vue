<script setup lang="ts">
import { defineAsyncComponent, ref } from "vue"

const Part = defineAsyncComponent(() => import("../components/EarlyPart.vue"))
const first = ref(0)
</script>

<template>
  <main>
    <h1>Early taps lazy</h1>
    <button id="first" type="button" @click="first++">First</button>
    <p id="out">first: {{ first }}</p>
    <Part />
  </main>
</template>
