<script setup lang="ts">
import Counter from "../islands/Counter.vue"
</script>

<template>
  <article>
    <h1>Full</h1>
    <Counter :start="2" label="Likes" />
  </article>
</template>
