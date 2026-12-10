<script setup lang="ts">
import { ref } from 'vue'
import { Toggle } from '@hamur/ui-vue/toggle'
import { ToggleGroup } from '@hamur/ui-vue/toggle-group'
import { play } from './_play'

const align = ref<string[]>(['left'])
const styles = ref<string[]>([])
</script>

<template>
  <div class="stack">
    <ToggleGroup
      class="toggle-group"
      :value="align"
      aria-label="Alignment"
      @value-change="(next: string[]) => (align = next)"
      v-bind="play('ToggleGroup')"
    >
      <Toggle class="toggle" value="left">Left</Toggle>
      <Toggle class="toggle" value="center">Center</Toggle>
      <Toggle class="toggle" value="right">Right</Toggle>
    </ToggleGroup>
    <ToggleGroup
      class="toggle-group"
      multiple
      aria-label="Text style"
      @value-change="(next: string[]) => (styles = next)"
      v-bind="play('ToggleGroup')"
    >
      <Toggle class="toggle" value="bold">Bold</Toggle>
      <Toggle class="toggle" value="italic">Italic</Toggle>
      <Toggle class="toggle" value="underline" disabled>Underline</Toggle>
    </ToggleGroup>
    <p class="muted">
      Align: {{ align.join(', ') || 'none' }}. Styles: {{ styles.join(', ') || 'none' }}
    </p>
  </div>
</template>
