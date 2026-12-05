<script lang="ts">
import type { PageMeta } from "hamur/app"

export const meta = { rules: { stream: true } } satisfies PageMeta
</script>

<script setup lang="ts">
import { Await, useData } from "@hamur/adapter-vue"
import type { Route } from "./+types/streamed"

const data = useData<Route.Name>()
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
    </Await>
  </main>
</template>
