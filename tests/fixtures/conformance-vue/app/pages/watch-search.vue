<script setup lang="ts">
import { ref, shallowRef, triggerRef } from "vue"
import { useAsyncData } from "@hamur/adapter-vue"
let calls = 0
const term = ref("a")
const filters = shallowRef({ page: 1 })
const order = ref(0)
function refreshFilters() {
  triggerRef(filters)
}
function search() {
  order.value++
  term.value = "b"
}
const { data } = useAsyncData(
  () => "search:" + term.value,
  async () => (typeof window === "undefined" ? "server" : term.value + ++calls),
  { watch: [order, filters] },
)
</script>
<template>
  <main>
    <button @click="search">Search again</button>
    <button @click="refreshFilters">Refresh filters</button>
    <p>{{ data }}</p>
  </main>
</template>
