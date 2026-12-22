<script lang="ts">
import type { PageMeta } from "hamur/app"
import { read } from "@hamur/adapter-vue"

const getProduct = () => ({ title: "Lamp" })

const listReviews = (): Promise<string[]> =>
  new Promise((resolve) => setTimeout(() => resolve(["Bright", "Sturdy"]), 300))

export const reads = { product: read(getProduct), reviews: read(listReviews, undefined, { lazy: true }) }

export const meta = { rules: { stream: true } } satisfies PageMeta
</script>

<script setup lang="ts">
import { Await, useData } from "@hamur/adapter-vue"

const data = useData(reads)
</script>

<template>
  <main>
    <h1>{{ data.product.title }}</h1>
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
