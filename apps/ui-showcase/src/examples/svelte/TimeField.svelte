<script lang="ts">
  import { TimeField } from '@hamur/ui-svelte/time-field'
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from '../play'
</script>

<Field.Root class="field">
  <Field.Label>Start time</Field.Label>
  <TimeField.Root class="date-field" locale="en-US" today="2026-11-07" hourCycle={12} {...play('Root')}>
    <TimeField.Input class="date-field-input" {...play('Input')}>
      {#snippet children({ segments })}
        {#each segments as segment (segment.index)}
          <TimeField.Segment {segment} class="date-field-segment" {...play('Segment')} />
        {/each}
      {/snippet}
    </TimeField.Input>
    <TimeField.Clear class="date-field-clear" {...play('Clear')}>×</TimeField.Clear>
  </TimeField.Root>
</Field.Root>
