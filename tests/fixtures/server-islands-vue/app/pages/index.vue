<script setup lang="ts">
import { ref } from "vue"
import { ServerIsland } from "@hamur/adapter-vue"

const count = ref(0)
</script>

<template>
  <article>
    <h1>Server islands</h1>
    <button type="button" id="bump" @click="count++">{{ `bumped ${count}` }}</button>
    <ServerIsland name="User">
      <template #fallback><p id="user-fallback">Loading the user</p></template>
    </ServerIsland>
    <a id="to-greeting" href="/greeting">Greeting</a>
  </article>
</template>
