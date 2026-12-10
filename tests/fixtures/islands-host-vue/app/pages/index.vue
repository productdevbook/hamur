<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import First from "#app/islands/react/Counter"
import Second from "#app/islands/svelte/Counter"
</script>

<template>
  <main>
    <h1>Vue host</h1>
    <Island :component="First" :props="{ start: 1, label: 'React' }" />
    <Island :component="Second" :props="{ start: 2, label: 'Svelte' }" />
  </main>
</template>
