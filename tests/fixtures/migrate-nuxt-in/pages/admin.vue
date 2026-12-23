<script setup lang="ts">
definePageMeta({ layout: "admin", middleware: ["auth"] });
const { $upper } = useNuxtApp();
const app = useNuxtApp();
const title = app.$upper("admin");
</script>

<template>
  <h1>{{ $upper("the") }} {{ title }}</h1>
</template>
