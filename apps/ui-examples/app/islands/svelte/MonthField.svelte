<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { MonthField } from '@hamur/ui-svelte/month-field'
  import { play } from './_play'
</script>

<Field.Root name="expiry" class="field">
  <Field.Label>Expiry date</Field.Label>
  <MonthField.Root
    class="date-field"
    locale="en-US"
    today="2026-11-07"
    min="2026-11"
    autoComplete="cc-exp"
    {...play('Root')}
  >
    <MonthField.Input class="date-field-input" {...play('Input')}>
      {#snippet children({ segments })}
        {#each segments as segment (segment.index)}
          <MonthField.Segment {segment} class="date-field-segment" {...play('Segment')} />
        {/each}
      {/snippet}
    </MonthField.Input>
    <MonthField.Clear class="date-field-clear" {...play('Clear')}>×</MonthField.Clear>
  </MonthField.Root>
  <Field.Description class="muted">The month and year printed on the card.</Field.Description>
</Field.Root>
