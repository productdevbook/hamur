<script lang="ts">
export const meta = { ssr: false, head: { title: "SPA" } }

document.documentElement.dataset.spa = "loaded"
</script>

<template>
  <main>
    <h1>SPA</h1>
  </main>
</template>
