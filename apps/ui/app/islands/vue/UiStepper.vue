<script setup lang="ts">
import {
  Stepper,
  StepperIndicator,
  StepperItem,
  StepperList,
  StepperNext,
  StepperPanel,
  StepperPrevious,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
  StepperValue,
} from '@hamur/ui/vue/stepper'

const steps = [
  { value: 'address', title: 'Address', body: 'Ship to 12 Analytical Row, London.' },
  { value: 'shipping', title: 'Shipping', body: 'Standard delivery, three to five days.' },
  { value: 'payment', title: 'Payment', body: 'Pay with the card ending in 4242.' },
]
</script>

<!-- shadcn has no Stepper; the steps are laid out with its Button for Back and Continue. -->
<template>
  <Stepper default-value="shipping" class="w-md max-w-full">
    <StepperList aria-label="Checkout">
      <StepperItem v-for="(step, index) in steps" :key="step.value" :value="step.value">
        <StepperTrigger>
          <StepperIndicator />
          <StepperTitle>{{ step.title }}</StepperTitle>
        </StepperTrigger>
        <StepperSeparator class="max-sm:hidden" v-if="index < steps.length - 1" />
      </StepperItem>
    </StepperList>
    <StepperPanel v-for="step in steps" :key="step.value" :value="step.value">
      {{ step.body }}
    </StepperPanel>
    <div class="flex items-center justify-between gap-2">
      <StepperPrevious>Back</StepperPrevious>
      <StepperValue />
      <StepperNext>Continue</StepperNext>
    </div>
  </Stepper>
</template>
