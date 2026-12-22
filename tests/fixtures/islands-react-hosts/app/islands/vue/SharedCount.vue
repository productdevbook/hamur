<script setup lang="ts">
import { useState } from "@hamur/adapter-vue"
import { onMounted, onUnmounted, ref } from "vue"
import { record, store } from "../../lib/store.ts"

const count = useState("count", () => 0)
const stored = ref(store.get())
let stop: (() => void) | undefined
onMounted(() => {
  stop = store.subscribe((value) => (stored.value = value))
  record("__mounted", "vue")
})
onUnmounted(() => {
  stop?.()
  record("__cleanups", "vue")
})

function add() {
  count.value++
  store.add()
}
</script>

<template>
  <div>
    <button type="button" id="vue-shared" @click="add">{{ `Vue ${count} ${stored}` }}</button>
  </div>
</template>
