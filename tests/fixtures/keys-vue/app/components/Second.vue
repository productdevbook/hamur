<script setup lang="ts">
import { useState } from "@hamur/adapter-vue"

const value = useState("second", () => 20)
</script>

<template>
  <p id="second">{{ value }}</p>
</template>
