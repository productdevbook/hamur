<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@hamur/ui-vue/button'
import { play } from '../play'

const count = ref(0)
</script>

<template>
  <div class="stack">
    <div class="row">
      <Button class="button" @click="count++" v-bind="play('Button')">Save changes</Button>
      <Button class="button" disabled v-bind="play('Button')">Disabled</Button>
      <Button class="button" disabled focusable-when-disabled v-bind="play('Button')"
        >Focusable</Button
      >
    </div>
    <p class="muted">Saved {{ count }} times</p>
  </div>
</template>
