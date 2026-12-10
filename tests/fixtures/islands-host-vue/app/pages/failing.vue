<script setup lang="ts">
import { ref } from "vue"
import { Island } from "@hamur/adapter-vue"
import Counter from "#app/islands/react/Counter"
import ReactBroken from "#app/islands/react/Broken"
import SvelteBroken from "#app/islands/svelte/Broken"

const count = ref(0)
</script>

<template>
  <main>
    <h1>Failing</h1>
    <button type="button" id="page-counter" @click="count++">{{ `Page ${count}` }}</button>
    <Island :component="Counter" :props="{ start: 1, label: 'React' }" />
    <Island :component="ReactBroken" :props="{}" />
    <Island :component="SvelteBroken" :props="{}" />
  </main>
</template>
