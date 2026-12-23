<script setup lang="ts">
const cart = useCartStore();
</script>

<template>
  <p>{{ cart.movies.length }}</p>
</template>
