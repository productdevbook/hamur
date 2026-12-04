<script setup lang="ts">
import { Link, useHead } from "@hamur/adapter-vue"

useHead({
  script: [
    {
      innerHTML:
        'if(!window.__navEvents){window.__navEvents=[];document.addEventListener("hamur:afternavigate",function(e){window.__navEvents.push(e.detail.type)})}',
    },
  ],
})
</script>

<template>
  <main>
    <h1>Events</h1>
    <p><Link to="/about">Events away</Link></p>
  </main>
</template>
