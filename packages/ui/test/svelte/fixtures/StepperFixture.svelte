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
    StepperValue,
  } from '../../../svelte/stepper'

  let { class: className }: { class?: string } = $props()

  const steps: { value: string; title: string; description?: string; invalid?: boolean }[] = [
    { value: 'address', title: 'Address', description: 'Where to ship' },
    { value: 'shipping', title: 'Shipping' },
    { value: 'payment', title: 'Payment', invalid: true },
  ]
</script>

<Stepper class={className} defaultValue="address">
  <StepperList aria-label="Checkout">
    {#each steps as step, index (step.value)}
      <StepperItem value={step.value} invalid={step.invalid}>
        <StepperTrigger>
          <StepperIndicator />
          <StepperTitle>{step.title}</StepperTitle>
          {#if step.description}
            <StepperDescription>{step.description}</StepperDescription>
          {/if}
        </StepperTrigger>
        {#if index < steps.length - 1}
          <StepperSeparator />
        {/if}
      </StepperItem>
    {/each}
  </StepperList>
  {#each steps as step (step.value)}
    <StepperPanel value={step.value}>{step.title} form</StepperPanel>
  {/each}
  <StepperPrevious>Back</StepperPrevious>
  <StepperValue />
  <StepperNext>Continue</StepperNext>
</Stepper>
