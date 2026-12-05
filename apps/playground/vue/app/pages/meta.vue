<script lang="ts">
import type { PageMeta } from "hamur/app"
import auth from "../middleware/auth.ts"

export const meta = { layout: "plain", middleware: [auth] } satisfies PageMeta
</script>

<script setup lang="ts">
import { Link, useApp } from "@hamur/adapter-vue"

const app = useApp()
</script>

<template>
  <main>
    <h1>Meta</h1>
    <p>Site: {{ String(app.siteName) }}</p>
    <nav><Link to="/">Home</Link> <Link to="/meta?guest=1">Guest redirect</Link></nav>
  </main>
</template>
