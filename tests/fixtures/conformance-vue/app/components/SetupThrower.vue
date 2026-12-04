<script setup lang="ts">
import { createError } from "hamur/app"

throw createError({ status: 404, message: "setup missing" })
</script>

<template>
  <p>Setup thrower</p>
</template>
