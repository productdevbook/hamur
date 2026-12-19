<script setup lang="ts">
import { NumberField } from '@hamur/ui-vue/number-field'
import { play } from './_play'
</script>

<template>
  <div class="stack">
    <NumberField.Root
      class="field"
      :default-value="21"
      :min="-20"
      :max="45"
      :step="0.5"
      locale="en-US"
      :format="{ style: 'unit', unit: 'celsius' }"
      v-bind="play('Root')"
    >
      <span class="nf-label">Temperature</span>
      <NumberField.Group class="nf-group" v-bind="play('Group')">
        <NumberField.Decrement
          class="button"
          aria-label="Decrease temperature"
          v-bind="play('Decrement')"
          >−</NumberField.Decrement
        >
        <NumberField.Input class="input nf-input" aria-label="Temperature" v-bind="play('Input')" />
        <NumberField.Increment
          class="button"
          aria-label="Increase temperature"
          v-bind="play('Increment')"
          >+</NumberField.Increment
        >
      </NumberField.Group>
    </NumberField.Root>
    <NumberField.Root
      class="field"
      :default-value="0.15"
      :min="0"
      :max="1"
      :step="0.01"
      locale="en-US"
      :format="{ style: 'percent' }"
      v-bind="play('Root')"
    >
      <span class="nf-label">Discount</span>
      <NumberField.Group class="nf-group" v-bind="play('Group')">
        <NumberField.Decrement
          class="button"
          aria-label="Decrease discount"
          v-bind="play('Decrement')"
          >−</NumberField.Decrement
        >
        <NumberField.Input class="input nf-input" aria-label="Discount" v-bind="play('Input')" />
        <NumberField.Increment
          class="button"
          aria-label="Increase discount"
          v-bind="play('Increment')"
          >+</NumberField.Increment
        >
      </NumberField.Group>
    </NumberField.Root>
  </div>
</template>
