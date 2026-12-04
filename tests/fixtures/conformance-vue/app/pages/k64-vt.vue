<script lang="ts">
import type { PageMeta } from "hamur/app"

export const meta = { viewTransition: true } satisfies PageMeta
</script>

<script setup lang="ts">
import { Link } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1 id="k64-vt">K64 view transition</h1>
    <p><Link to="/k64-vt?step=2">K64 step two</Link></p>
  </main>
</template>
