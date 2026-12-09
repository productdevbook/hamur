<script lang="ts">
  import { NumberField } from '../../src/number-field'

  let {
    inputProps = {},
    controlled = false,
    value: valueProp = null,
    onValueChange,
    ...props
  }: {
    inputProps?: Record<string, unknown>
    /** Holds the value in the fixture and passes it down, as a parent component would. */
    controlled?: boolean
    value?: number | null
    onValueChange?: (value: number | null, details: any) => void
    [key: string]: unknown
  } = $props()

  // svelte-ignore state_referenced_locally
  let value = $state<number | null>(valueProp)
</script>

{#if controlled}
  <NumberField.Root
    {value}
    onValueChange={(next, details) => {
      value = next
      onValueChange?.(next, details)
    }}
    {...props}
  >
    <NumberField.Group data-testid="group">
      <NumberField.Decrement data-testid="decrement">-</NumberField.Decrement>
      <NumberField.Input data-testid="input" {...inputProps} />
      <NumberField.Increment data-testid="increment">+</NumberField.Increment>
    </NumberField.Group>
  </NumberField.Root>
{:else}
  <NumberField.Root {onValueChange} {...props}>
    <NumberField.Group data-testid="group">
      <NumberField.Decrement data-testid="decrement">-</NumberField.Decrement>
      <NumberField.Input data-testid="input" {...inputProps} />
      <NumberField.Increment data-testid="increment">+</NumberField.Increment>
    </NumberField.Group>
  </NumberField.Root>
{/if}
