<script setup lang="ts">
import { useRouter } from "@hamur/adapter-vue"

const router = useRouter()

function search(event: Event): void {
  void router.navigate(`/k65-search?q=${(event.target as HTMLInputElement).value}`, { replace: true })
}
</script>

<template>
  <main>
    <h1>K65 search</h1>
    <input id="k65-q" @input="search" />
  </main>
</template>
