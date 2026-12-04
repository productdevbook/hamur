<script setup lang="ts">
import { useId } from "@hamur/adapter-vue"

const id = useId()
const other = useId()
</script>

<template>
  <main>
    <h1>Ids</h1>
    <label :for="id">Name</label>
    <input :id="id" />
    <label :for="other">Email</label>
    <input :id="other" />
  </main>
</template>
