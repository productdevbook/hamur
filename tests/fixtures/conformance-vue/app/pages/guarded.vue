<script lang="ts">
import type { PageMeta } from "hamur/app"
import auth from "../middleware/auth.ts"

export const meta = { middleware: auth } satisfies PageMeta
</script>

<template>
  <main>
    <h1>Guarded</h1>
  </main>
</template>
