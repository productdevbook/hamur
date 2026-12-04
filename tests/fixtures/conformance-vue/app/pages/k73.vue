<script setup lang="ts">
import { useAsyncData } from "@hamur/adapter-vue"
import { k73GoAway } from "#server"

const { data } = useAsyncData(k73GoAway)
</script>

<template>
  <main>
    <h1>K73</h1>
    <p>Data: {{ data ?? "none" }}</p>
  </main>
</template>
