<script setup lang="ts">
import { ref } from "vue"
import { getPost } from "#server"

const title = ref("none")
const call = async () => {
  title.value = (await getPost("hello")).title
}
</script>

<template>
  <main>
    <h1>Functions</h1>
    <button type="button" @click="call">Call getPost</button>
    <p>Title: {{ title }}</p>
  </main>
</template>
