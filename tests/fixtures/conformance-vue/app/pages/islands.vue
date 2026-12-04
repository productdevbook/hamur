<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Counter from "../islands/Counter.vue"
import Only from "../islands/Only.vue"
</script>

<template>
  <article>
    <h1>K70 islands</h1>
    <Island :component="Only" on="only">
      <template #fallback>
        <p id="k70-only-fallback">K70 only fallback</p>
      </template>
    </Island>
    <div style="height: 3000px"></div>
    <Island :component="Counter" :props="{ start: 0 }" on="visible" />
  </article>
</template>
