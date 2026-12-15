<script setup lang="ts">
import { ref } from "vue"
import Card from "../components/Card.vue"

const count = ref(0)
</script>

<template>
  <Card id="counter-card">
    <button type="button" id="counter" @click="count++">{{ `Count ${count}` }}</button>
  </Card>
</template>
