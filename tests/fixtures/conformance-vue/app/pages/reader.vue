<script setup lang="ts">
import { ref } from "vue"
import { useFetch } from "@hamur/adapter-vue"

const show = ref(true)
const { data } = useFetch<number>("/api/n")
</script>

<template>
  <main>
    <button type="button" @click="show = !show">Toggle</button>
    <p v-if="show">Reader: {{ data ?? "none" }}</p>
  </main>
</template>
