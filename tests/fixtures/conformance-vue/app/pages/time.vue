<script setup lang="ts">
import { Time } from "@hamur/adapter-vue"
</script>

<template>
  <main>
    <h1>Time page</h1>
    <p>
      <Time datetime="2024-03-15T14:30:00Z" locale="en" time-zone="America/New_York" date-style="medium" id="abs" />
    </p>
    <p><Time datetime="2020-01-01T00:00:00Z" locale="en" :relative="true" id="rel" /></p>
  </main>
</template>
