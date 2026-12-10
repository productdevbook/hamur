<script lang="ts">
  import {
    NumberField,
    NumberFieldDecrement,
    NumberFieldGroup,
    NumberFieldIncrement,
    NumberFieldInput,
    NumberFieldScrubArea,
  } from '../../../svelte/number-field'

  let { disabled, example = 'stepper' }: { disabled?: boolean; example?: 'stepper' | 'icons' } =
    $props()
</script>

{#if example === 'stepper'}
  <NumberField defaultValue={5} {disabled}>
    <NumberFieldScrubArea>
      <!-- svelte-ignore a11y_label_has_associated_control -->
      <label>Amount</label>
    </NumberFieldScrubArea>
    <NumberFieldGroup>
      <NumberFieldDecrement />
      <NumberFieldInput aria-label="Amount" />
      <NumberFieldIncrement />
    </NumberFieldGroup>
  </NumberField>
{:else}
  <NumberField>
    <NumberFieldDecrement />
    <NumberFieldIncrement>More</NumberFieldIncrement>
  </NumberField>
{/if}
