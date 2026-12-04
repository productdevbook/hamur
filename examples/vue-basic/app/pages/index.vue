<script setup lang="ts">
import { ref } from "vue"
import { useHead, useRoute } from "@hamur/adapter-vue"

const count = ref(0)
const route = useRoute()
useHead({ title: "Home" })
</script>

<template>
  <main>
    <h1>vue-basic</h1>
    <p>Route: {{ route.path }}</p>
    <button type="button" @click="count++">Count {{ count }}</button>
  </main>
</template>
