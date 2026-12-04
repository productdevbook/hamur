<script setup lang="ts">
await new Promise((resolve) => setTimeout(resolve, 50))
// fails on the server only, so a client that renders the child again shows it instead of the server's fallback
if (typeof window === "undefined") throw new Error("late kaboom")
</script>

<template>
  <p>Late thrower</p>
</template>
