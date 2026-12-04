<script setup lang="ts">
import { useAnnouncer } from "@hamur/adapter-vue"

const announcer = useAnnouncer()
</script>

<template>
  <main>
    <h1>K65 announce</h1>
    <button type="button" @click="announcer.assertive('Saved')">K65 save</button>
  </main>
</template>
