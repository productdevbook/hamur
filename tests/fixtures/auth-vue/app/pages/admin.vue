<script lang="ts">
import { auth } from "@hamur/auth/route-middleware"

export const meta = { middleware: [auth] }
</script>

<template>
  <main>
    <h1>Admin</h1>
  </main>
</template>
