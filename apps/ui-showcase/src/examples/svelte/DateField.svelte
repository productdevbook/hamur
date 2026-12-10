<script lang="ts">
  import { DateField } from '@hamur/ui-svelte/date-field'
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from '../play'
</script>

<Field.Root class="field">
  <Field.Label>Due date</Field.Label>
  <DateField.Root class="date-field" locale="en-US" today="2026-11-07" {...play('Root')}>
    <DateField.Input class="date-field-input" {...play('Input')}>
      {#snippet children({ segments })}
        {#each segments as segment (segment.index)}
          <DateField.Segment {segment} class="date-field-segment" {...play('Segment')} />
        {/each}
      {/snippet}
    </DateField.Input>
    <DateField.Clear class="date-field-clear" {...play('Clear')}>×</DateField.Clear>
  </DateField.Root>
</Field.Root>
