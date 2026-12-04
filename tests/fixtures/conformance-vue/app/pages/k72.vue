<script setup lang="ts">
import { Link, useAsyncData, useRoute } from "@hamur/adapter-vue"
import { k72Item } from "#server"

const route = useRoute()
const { data } = useAsyncData(k72Item, () => ({ id: String(route.query.id ?? "a") }))
</script>

<template>
  <main>
    <h1>K72</h1>
    <p>Item: {{ data?.id ?? "loading" }}</p>
    <Link to="/k72?id=b">Item b</Link>
    <Link to="/k73">Go away</Link>
  </main>
</template>
