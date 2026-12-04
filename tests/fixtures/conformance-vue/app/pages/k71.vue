<script setup lang="ts">
import { useAction, useAsyncData } from "@hamur/adapter-vue"
import { k71Add, k71AddFresh, k71List } from "#server"

const { data } = useAsyncData(k71List)
const add = useAction(k71Add)
const fresh = useAction(k71AddFresh)
</script>

<template>
  <main>
    <h1>K71</h1>
    <ul>
      <li v-for="(note, at) in data ?? []" :key="at">{{ note }}</li>
    </ul>
    <p>Notes: {{ (data ?? []).length }}</p>
    <button type="button" @click="add.run('plain')">Add note</button>
    <button type="button" @click="fresh.run('fresh')">Add fresh note</button>
  </main>
</template>
