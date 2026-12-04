<script setup lang="ts">
import { ref } from "vue"
import { useAsyncData } from "@hamur/adapter-vue"
import First from "../components/First.vue"
import Second from "../components/Second.vue"

const key = ref("ref-key")
const { data } = await useAsyncData(key, async () => "from-ref")
</script>

<template>
  <main>
    <First />
    <Second />
    <p id="third">{{ data }}</p>
  </main>
</template>
