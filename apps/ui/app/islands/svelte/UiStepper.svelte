<script lang="ts">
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
  } from '@hamur/ui/svelte/stepper'

  const steps = [
    { value: 'address', title: 'Address', body: 'Ship to 12 Analytical Row, London.' },
    { value: 'shipping', title: 'Shipping', body: 'Standard delivery, three to five days.' },
    { value: 'payment', title: 'Payment', body: 'Pay with the card ending in 4242.' },
  ]
</script>

<!-- shadcn has no Stepper; the steps are laid out with its Button for Back and Continue. -->
<Stepper defaultValue="shipping" class="w-md max-w-full">
  <StepperList aria-label="Checkout">
    {#each steps as step, index (step.value)}
      <StepperItem value={step.value}>
        <StepperTrigger>
          <StepperIndicator />
          <StepperTitle>{step.title}</StepperTitle>
        </StepperTrigger>
        {#if index < steps.length - 1}
          <StepperSeparator class="max-sm:hidden" />
        {/if}
      </StepperItem>
    {/each}
  </StepperList>
  {#each steps as step (step.value)}
    <StepperPanel value={step.value}>{step.body}</StepperPanel>
  {/each}
  <div class="flex items-center justify-between gap-2">
    <StepperPrevious>Back</StepperPrevious>
    <StepperValue />
    <StepperNext>Continue</StepperNext>
  </div>
</Stepper>
