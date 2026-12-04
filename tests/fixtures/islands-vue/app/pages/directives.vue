<script lang="ts">
export const meta = { hydrate: "islands" }
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Below from "../islands/Below.vue"
import Eager from "../islands/Eager.vue"
import Idle from "../islands/Idle.vue"
import Narrow from "../islands/Narrow.vue"
import Only from "../islands/Only.vue"
</script>

<template>
  <article>
    <h1>Directives</h1>
    <Island :component="Eager" :props="{ label: 'eager' }" />
    <Island :component="Idle" :props="{ label: 'idle' }" on="idle" />
    <Island :component="Narrow" :props="{ label: 'narrow' }" :on="{ media: '(max-width: 600px)' }" />
    <Island :component="Only" :props="{ label: 'only' }" on="only">
      <template #fallback>
        <p id="only-fallback">only-fallback</p>
      </template>
    </Island>
    <div style="height: 3000px"></div>
    <Island :component="Below" :props="{ label: 'below' }" on="visible" />
  </article>
</template>
