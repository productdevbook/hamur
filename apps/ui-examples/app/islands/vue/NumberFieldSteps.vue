<script setup lang="ts">
import { ref } from 'vue'
import { NumberField } from '@hamur/ui-vue/number-field'
import { play } from './_play'

const volume = ref<number | null>(40)
</script>

<template>
  <div class="stack">
    <NumberField.Root
      class="field"
      :default-value="40"
      :min="0"
      :max="100"
      :step="5"
      :small-step="1"
      :large-step="25"
      locale="en-US"
      snap-on-step
      @value-change="(next: number | null) => (volume = next)"
      v-bind="play('Root')"
    >
      <span class="nf-label">Volume</span>
      <NumberField.Group class="nf-group" v-bind="play('Group')">
        <NumberField.Decrement
          class="button"
          aria-label="Decrease volume"
          v-bind="play('Decrement')"
          >−</NumberField.Decrement
        >
        <NumberField.Input class="input nf-input" aria-label="Volume" v-bind="play('Input')" />
        <NumberField.Increment
          class="button"
          aria-label="Increase volume"
          v-bind="play('Increment')"
          >+</NumberField.Increment
        >
      </NumberField.Group>
    </NumberField.Root>
    <p class="muted">
      Arrows step by 5, Alt by 1 and Shift by 25. Each step lands on a multiple of its own size.
    </p>
    <p class="muted">Volume is {{ volume ?? 'empty' }}</p>
  </div>
</template>
