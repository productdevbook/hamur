<script setup lang="ts">
import { ref } from 'vue'
import { NumberField } from '@hamur/ui-vue/number-field'
import { play } from './_play'

const quantity = ref<number | null>(2)
</script>

<template>
  <div class="stack">
    <NumberField.Root
      class="stack"
      :default-value="2"
      :min="1"
      :max="10"
      @value-change="(next: number | null) => (quantity = next)"
      v-bind="play('Root')"
    >
      <NumberField.ScrubArea class="scrub" v-bind="play('ScrubArea')">
        <span>Quantity</span>
        <NumberField.ScrubAreaCursor class="scrub-cursor" v-bind="play('ScrubAreaCursor')"
          >↔</NumberField.ScrubAreaCursor
        >
      </NumberField.ScrubArea>
      <NumberField.Group class="nf-group" v-bind="play('Group')">
        <NumberField.Decrement class="button" aria-label="Decrease" v-bind="play('Decrement')"
          >−</NumberField.Decrement
        >
        <NumberField.Input class="input nf-input" aria-label="Quantity" v-bind="play('Input')" />
        <NumberField.Increment class="button" aria-label="Increase" v-bind="play('Increment')"
          >+</NumberField.Increment
        >
      </NumberField.Group>
    </NumberField.Root>
    <p class="muted">Quantity is {{ quantity ?? 'empty' }}</p>
    <NumberField.Root
      :default-value="19.99"
      :step="0.5"
      locale="en-US"
      :format="{ style: 'currency', currency: 'USD' }"
      v-bind="play('Root')"
    >
      <NumberField.Group class="nf-group" v-bind="play('Group')">
        <NumberField.Decrement
          class="button"
          aria-label="Lower the price"
          v-bind="play('Decrement')"
          >−</NumberField.Decrement
        >
        <NumberField.Input class="input nf-input" aria-label="Price" v-bind="play('Input')" />
        <NumberField.Increment
          class="button"
          aria-label="Raise the price"
          v-bind="play('Increment')"
          >+</NumberField.Increment
        >
      </NumberField.Group>
    </NumberField.Root>
  </div>
</template>
