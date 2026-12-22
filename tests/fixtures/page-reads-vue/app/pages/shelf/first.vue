<script lang="ts">
export const meta = { layout: "shelf" }
</script>

<script setup lang="ts">
import { Link, useData } from "@hamur/adapter-vue"
import { reads } from "../../layouts/shelf.vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>First shelf</h1>
    <p>Visit {{ data.visit.run }} of the shelf</p>
    <Link to="/shelf/second">Second</Link>
  </main>
</template>
