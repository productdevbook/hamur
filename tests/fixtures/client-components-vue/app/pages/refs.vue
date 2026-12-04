<script setup lang="ts">
import { ref } from "vue"
import ClientMap from "../components/Map.client.vue"

const map = ref<{ greet(): void } | null>(null)
</script>

<template>
  <main>
    <h1>Refs</h1>
    <ClientMap ref="map" />
    <button id="greet" @click="map?.greet()">Greet</button>
  </main>
</template>
