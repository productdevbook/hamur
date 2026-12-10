<script setup lang="ts">
import { VisuallyHidden } from '@hamur/ui-vue/visually-hidden'
import { play } from './_play'
</script>

<template>
  <div class="stack vh-frame">
    <label>
      <VisuallyHidden v-bind="play('VisuallyHidden')">Search invoices</VisuallyHidden>
      <input class="input" type="search" placeholder="Search invoices" />
    </label>
  </div>
</template>
