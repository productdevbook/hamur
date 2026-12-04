<script setup lang="ts">
import { useFetch, useState } from "@hamur/adapter-vue"

const { data } = useFetch<number>("/api/n")
const k48 = useState("k48", () => (import.meta.server ? "from-build" : "from-client"))
</script>

<template>
  <main>
    <p>Fetch: {{ data ?? "none" }}</p>
    <p>State: {{ k48 }}</p>
  </main>
</template>
