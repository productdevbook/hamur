<script setup lang="ts">
import { ref } from 'vue'
import { Input } from '@hamur/ui-vue/input'
import { play } from './_play'

const value = ref('')
</script>

<template>
  <div class="stack">
    <Input
      class="input"
      aria-label="Name"
      placeholder="Your name"
      @value-change="(next: string) => (value = next)"
      v-bind="play('Input')"
    />
    <Input
      class="input"
      aria-label="Disabled"
      placeholder="Disabled"
      disabled
      v-bind="play('Input')"
    />
    <p class="muted">You typed: {{ value }}</p>
  </div>
</template>
