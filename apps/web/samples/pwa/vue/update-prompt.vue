<script setup lang="ts">
import { useAppUpdate } from "@hamur/adapter-vue"
import { usePwa } from "@hamur/pwa/vue"

const { needRefresh, installable, update, install } = usePwa()
const { available } = useAppUpdate()
</script>

<template>
  <p v-if="needRefresh" role="status">A new version is ready. <button @click="update()">Update</button></p>
  <p v-else-if="available" role="status">The app changed on the server. The next link you click loads it.</p>
  <button v-else-if="installable" @click="install()">Install the app</button>
</template>
