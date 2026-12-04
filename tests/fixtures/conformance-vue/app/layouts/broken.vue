<script setup lang="ts">
import { createError } from "hamur/app"

throw createError({ status: 418, message: "layout teapot" })
</script>

<template>
  <div>
    <header>Broken layout</header>
    <slot />
  </div>
</template>
