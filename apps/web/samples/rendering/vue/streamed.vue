<script lang="ts">
import type { PageMeta } from "hamur/app"

export const meta = { rules: { stream: true } } satisfies PageMeta
</script>

<script setup lang="ts">
import { Await, useData } from "@hamur/adapter-vue"

const data = useData<{ title: string; reviews: Promise<string[]> }>()
</script>

<template>
  <main>
    <h1>{{ data.title }}</h1>
    <Await :resolve="data.reviews">
      <template #fallback><p>Loading reviews</p></template>
      <template #default="{ value }">
        <ul>
          <li v-for="text in value" :key="text">{{ text }}</li>
        </ul>
      </template>
      <template #error="{ error }"
        ><p>{{ error.message }}</p></template
      >
    </Await>
  </main>
</template>
