<script setup lang="ts">
import { useCartStore } from "#app/stores/cart.ts";

const cart = useCartStore();
</script>

<template>
  <p>{{ cart.movies.length }}</p>
</template>
