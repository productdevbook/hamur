<script setup lang="ts">
import { useAsyncData } from "@hamur/adapter-vue"
import IdField from "./IdField.vue"

useAsyncData("ids-data", async () => "Ada")
</script>

<template>
  <IdField label="Shared" />
</template>
