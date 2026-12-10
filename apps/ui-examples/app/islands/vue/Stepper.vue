<script setup lang="ts">
import { Stepper } from '@hamur/ui-vue/stepper'
import { play } from './_play'

const steps = [
  { value: 'address', title: 'Address', body: 'Ship to 12 Analytical Row, London.' },
  { value: 'shipping', title: 'Shipping', body: 'Standard delivery, three to five days.' },
  { value: 'payment', title: 'Payment', body: 'Pay with the card ending in 4242.' },
]
</script>

<template>
  <Stepper.Root class="stepper" default-value="address" v-bind="play('Root')">
    <Stepper.List class="stepper-list" aria-label="Checkout" v-bind="play('List')">
      <Stepper.Item
        v-for="(step, index) in steps"
        :key="step.value"
        :value="step.value"
        class="stepper-item"
        v-bind="play('Item')"
      >
        <Stepper.Trigger class="stepper-trigger" v-bind="play('Trigger')">
          <Stepper.Indicator class="stepper-indicator" v-bind="play('Indicator')" />
          <Stepper.Title class="stepper-title" v-bind="play('Title')">{{
            step.title
          }}</Stepper.Title>
        </Stepper.Trigger>
        <Stepper.Separator
          v-if="index < steps.length - 1"
          class="stepper-separator"
          v-bind="play('Separator')"
        />
      </Stepper.Item>
    </Stepper.List>
    <Stepper.Panel
      v-for="step in steps"
      :key="step.value"
      :value="step.value"
      class="stepper-panel"
      v-bind="play('Panel')"
      >{{ step.body }}</Stepper.Panel
    >
    <div class="stepper-nav">
      <Stepper.Previous class="button" v-bind="play('Previous')">Back</Stepper.Previous>
      <Stepper.Value class="stepper-value" v-bind="play('Value')" />
      <Stepper.Next class="button" v-bind="play('Next')">Continue</Stepper.Next>
    </div>
  </Stepper.Root>
</template>
