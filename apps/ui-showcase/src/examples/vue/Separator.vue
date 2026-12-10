<script setup lang="ts">
import { Separator } from '@hamur/ui-vue/separator'
import { play } from '../play'
</script>

<template>
  <div class="stack">
    <div>
      <strong>Base UI</strong>
      <p class="muted">An unstyled component library.</p>
    </div>
    <Separator class="separator" v-bind="play('Separator')" />
    <div class="row separated">
      <span>Docs</span>
      <Separator class="separator" orientation="vertical" v-bind="play('Separator')" />
      <span>Components</span>
      <Separator class="separator" orientation="vertical" v-bind="play('Separator')" />
      <span>Releases</span>
    </div>
  </div>
</template>
