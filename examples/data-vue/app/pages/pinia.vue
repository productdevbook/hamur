<script setup lang="ts">
import { useVisitor } from "../../shared/visitor.ts"

const visitor = useVisitor()
</script>

<template>
  <main>
    <h1>pinia</h1>
    <p>Served at {{ visitor.servedAt }}</p>
    <p>Hello, {{ visitor.name }}</p>
    <button @click="visitor.rename('Ada')">Rename</button>
  </main>
</template>
