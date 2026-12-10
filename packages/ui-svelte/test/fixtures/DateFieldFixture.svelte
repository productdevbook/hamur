<script lang="ts">
  import { DateField } from '../../src/date-field'
  import type { DateString } from '@hamur/ui-core'
  import { Field } from '../../src/field'

  let {
    controlled = false,
    /** With `controlled`, the parent ignores changes and keeps its value. */
    keep = false,
    label,
    snippet = false,
    value: valueProp = null,
    onValueChange,
    ...props
  }: {
    controlled?: boolean
    keep?: boolean
    label?: string
    snippet?: boolean
    value?: DateString | null
    onValueChange?: (value: DateString | null, details: any) => void
    [key: string]: unknown
  } = $props()

  // svelte-ignore state_referenced_locally
  let value = $state<DateString | null>(valueProp)

  function handleChange(next: DateString | null, details: any) {
    onValueChange?.(next, details)
    if (!keep) {
      value = next
    }
  }
</script>

{#snippet field()}
  <DateField.Root
    data-testid="root"
    {...props}
    {...controlled ? { value } : {}}
    onValueChange={controlled ? handleChange : onValueChange}
  >
    {#if snippet}
      <DateField.Input data-testid="input">
        {#snippet children({ segments })}
          {#each segments as segment (segment.index)}
            <DateField.Segment {segment} data-testid={`segment-${segment.type}`} />
          {/each}
        {/snippet}
      </DateField.Input>
    {:else}
      <DateField.Input data-testid="input" />
    {/if}
    <DateField.Clear data-testid="clear" />
  </DateField.Root>
{/snippet}

{#if label}
  <Field.Root name="date">
    <Field.Label data-testid="label">{label}</Field.Label>
    {@render field()}
  </Field.Root>
{:else}
  {@render field()}
{/if}
<span data-testid="value">{value ?? ''}</span>
