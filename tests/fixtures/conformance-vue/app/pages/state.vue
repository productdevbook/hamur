<script setup lang="ts">
import { useState } from "@hamur/adapter-vue"

const greeting = useState("greeting", () => "server")
</script>

<template>
  <main>
    <h1>State: {{ greeting }}</h1>
  </main>
</template>
