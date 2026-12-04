<script setup lang="ts">
import { ref } from "vue"

const count = ref(0)
const renders = globalThis as { __renders?: number }
const track = () => {
  if (typeof document !== "undefined") renders.__renders = (renders.__renders ?? 0) + 1
  return ""
}
</script>

<template>
  <main>
    <h1>Counter</h1>
    <button type="button" @click="count++">Count {{ count }}</button>
    <p class="mark">Mark</p>
    <p id="box" :class="$style.box">Box</p>
    {{ track() }}
  </main>
</template>

<style>
.mark {
  color: red;
}
</style>

<style module>
.box {
  color: red;
}
</style>
