<script setup lang="ts">
import { useAsyncData } from "@hamur/adapter-vue"
import IdField from "../components/IdField.vue"
import IdShared from "../components/IdShared.vue"

const { data } = useAsyncData("ids-data", async () => "Ada")
</script>

<template>
  <main>
    <h1>Ids</h1>
    <p>Data: {{ data }}</p>
    <IdField label="Own" />
    <IdShared />
  </main>
</template>
