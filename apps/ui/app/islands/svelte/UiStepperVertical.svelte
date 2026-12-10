<script lang="ts">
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
  } from '@hamur/ui/svelte/stepper'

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
<Stepper orientation="vertical" defaultValue="shipping" class="w-sm max-w-full">
  <StepperList aria-label="Checkout">
    {#each steps as step, index (step.value)}
      <StepperItem value={step.value}>
        <StepperTrigger>
          <StepperIndicator />
          <span class="flex flex-col items-start gap-0.5">
            <StepperTitle>{step.title}</StepperTitle>
            <StepperDescription>{step.description}</StepperDescription>
          </span>
        </StepperTrigger>
        {#if index < steps.length - 1}
          <StepperSeparator />
        {/if}
        <StepperPanel value={step.value}>
          <p>{step.body}</p>
          <div class="mt-3 flex gap-2">
            {#if index > 0}
              <StepperPrevious size="sm">Back</StepperPrevious>
            {/if}
            {#if index < steps.length - 1}
              <StepperNext size="sm">Continue</StepperNext>
            {/if}
          </div>
        </StepperPanel>
      </StepperItem>
    {/each}
  </StepperList>
</Stepper>
