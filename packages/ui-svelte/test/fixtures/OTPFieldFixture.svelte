<script lang="ts">
  import { OTPField } from '../../src/otp-field'

  let {
    length = 6,
    total = length,
    trailing = false,
    controlled = false,
    value: valueProp,
    onValueChange,
    inputProps = {},
    ...props
  }: {
    length?: number
    /** With `trailing`, the number of slots the keys count from. */
    total?: number
    /** Keys the slots by their position from the end, so the leading slots unmount first. */
    trailing?: boolean
    /** Holds the value in the fixture and passes it down, as a parent component would. */
    controlled?: boolean
    value?: string
    onValueChange?: (value: string, details: any) => void
    inputProps?: Record<string, unknown>
    [key: string]: unknown
  } = $props()

  // svelte-ignore state_referenced_locally
  let value = $state<string | undefined>(valueProp)

  const keys = $derived(
    Array.from({ length }, (_, index) => (trailing ? total - length + index : index)),
  )
</script>

{#snippet slots()}
  {#each keys as key (key)}
    <OTPField.Input data-testid={`input-${key}`} {...inputProps} />
  {/each}
{/snippet}

{#if controlled}
  <OTPField.Root
    data-testid="root"
    {length}
    {value}
    onValueChange={(next, details) => {
      value = next
      onValueChange?.(next, details)
    }}
    {...props}
  >
    {@render slots()}
  </OTPField.Root>
{:else}
  <OTPField.Root data-testid="root" {length} value={valueProp} {onValueChange} {...props}>
    {@render slots()}
  </OTPField.Root>
{/if}
