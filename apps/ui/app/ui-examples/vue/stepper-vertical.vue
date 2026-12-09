<script setup lang="ts">
import {
  Stepper,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from '@/components/ui/stepper'

const steps = [
  {
    value: 'address',
    title: 'Address',
    description: 'Where to ship',
    body: 'Ship to 12 Analytical Row, London.',
  },
  {
    value: 'shipping',
    title: 'Shipping',
    description: 'How fast',
    body: 'Standard delivery, three to five days.',
  },
  {
    value: 'payment',
    title: 'Payment',
    description: 'How to pay',
    body: 'Pay with the card ending in 4242.',
  },
]
</script>

<!-- shadcn has no Stepper; each panel sits in its step, under the title. -->
<template>
  <Stepper orientation="vertical" default-value="shipping" class="w-sm max-w-full">
    <StepperList aria-label="Checkout">
      <StepperItem v-for="(step, index) in steps" :key="step.value" :value="step.value">
        <StepperTrigger>
          <StepperIndicator />
          <span class="flex flex-col items-start gap-0.5">
            <StepperTitle>{{ step.title }}</StepperTitle>
            <StepperDescription>{{ step.description }}</StepperDescription>
          </span>
        </StepperTrigger>
        <StepperSeparator v-if="index < steps.length - 1" />
        <StepperPanel :value="step.value">
          <p>{{ step.body }}</p>
          <div class="mt-3 flex gap-2">
            <StepperPrevious v-if="index > 0" size="sm">Back</StepperPrevious>
            <StepperNext v-if="index < steps.length - 1" size="sm">Continue</StepperNext>
          </div>
        </StepperPanel>
      </StepperItem>
    </StepperList>
  </Stepper>
</template>
