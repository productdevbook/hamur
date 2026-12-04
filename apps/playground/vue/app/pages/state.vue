<script setup lang="ts">
import { Link, useState } from "@hamur/adapter-vue"

const greeting = useState("greeting", () => "server")
</script>

<template>
  <main>
    <h1>State: {{ greeting }}</h1>
    <button type="button" @click="greeting = 'client'">Set client</button>
    <nav>
      <Link to="/">Home</Link>
    </nav>
  </main>
</template>
