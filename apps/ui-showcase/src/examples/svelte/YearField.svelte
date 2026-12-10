<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { YearField } from '@hamur/ui-svelte/year-field'
  import { play } from '../play'
</script>

<Field.Root name="born" class="field">
  <Field.Label>Birth year</Field.Label>
  <YearField.Root
    class="date-field"
    locale="en-US"
    today="2026-11-07"
    max="2026"
    autoComplete="bday"
    {...play('Root')}
  >
    <YearField.Input class="date-field-input" {...play('Input')}>
      {#snippet children({ segments })}
        {#each segments as segment (segment.index)}
          <YearField.Segment {segment} class="date-field-segment" {...play('Segment')} />
        {/each}
      {/snippet}
    </YearField.Input>
    <YearField.Clear class="date-field-clear" {...play('Clear')}>×</YearField.Clear>
  </YearField.Root>
</Field.Root>
