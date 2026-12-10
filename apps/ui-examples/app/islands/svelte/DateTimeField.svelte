<script lang="ts">
  import { DateTimeField } from '@hamur/ui-svelte/date-time-field'
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from './_play'

  let value = $state<string | null>(null)
</script>

<Field.Root class="field">
  <Field.Label>Meeting</Field.Label>
  <DateTimeField.Root
    class="date-field"
    locale="en-US"
    today="2026-11-07"
    {...play('Root', { onValueChange: (next: string | null) => (value = next) })}
  >
    <DateTimeField.Input class="date-field-input" {...play('Input')}>
      {#snippet children({ segments })}
        {#each segments as segment (segment.index)}
          <DateTimeField.Segment {segment} class="date-field-segment" {...play('Segment')} />
        {/each}
      {/snippet}
    </DateTimeField.Input>
    <DateTimeField.Clear class="date-field-clear" {...play('Clear')}>×</DateTimeField.Clear>
  </DateTimeField.Root>
  <p class="muted">Value: {value ?? 'none'}</p>
</Field.Root>
