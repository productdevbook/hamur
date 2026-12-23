<script lang="ts">
import { read } from "@hamur/adapter-vue"
import type { PageMeta } from "hamur/app"
import { getProduct, getReviews } from "#server"

export const meta = { rules: { stream: true } } satisfies PageMeta
export const reads = {
  product: read(getProduct, { id: "lamp" }),
  reviews: read(getReviews, { id: "lamp" }, { lazy: true }),
}
</script>

<script setup lang="ts">
import { Await, useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>{{ data.product.name }}</h1>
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
