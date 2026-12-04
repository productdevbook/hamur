<script setup lang="ts">
import { Link, useBlocker } from "@hamur/adapter-vue"

const dirty = () => (globalThis.document?.querySelector<HTMLTextAreaElement>('[name="k60-note"]')?.value ?? "") !== ""
const blocker = useBlocker(dirty)
</script>

<template>
  <main>
    <h1>K60 dirty</h1>
    <form>
      <textarea name="k60-note"></textarea>
    </form>
    <p><Link to="/about">K60 dirty leave</Link></p>
    <div v-if="blocker.state === 'blocked'" role="dialog">
      <p>Unsaved changes. Leave for {{ blocker.location?.path }}?</p>
      <button type="button" @click="blocker.reset()">Stay</button>
      <button type="button" @click="blocker.proceed()">Leave</button>
    </div>
  </main>
</template>
