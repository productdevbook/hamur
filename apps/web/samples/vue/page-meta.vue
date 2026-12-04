<script lang="ts">
import type { PageMeta } from "hamur/app"
import auth from "../middleware/auth.ts"

export const meta = { layout: "admin", middleware: [auth] } satisfies PageMeta
</script>

<script setup lang="ts">
import { useHead } from "@hamur/adapter-vue"

useHead({ title: "Admin" })
</script>

<template>
  <h1>Admin</h1>
</template>
