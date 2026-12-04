<script setup lang="ts">
import { useState } from "@hamur/adapter-vue"

const value = useState("first", () => 10)
</script>

<template>
  <p id="first">{{ value }}</p>
</template>
