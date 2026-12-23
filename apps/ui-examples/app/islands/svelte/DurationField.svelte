<script lang="ts">
  import { DurationField } from '@hamur/ui-svelte/duration-field'
  import { Field } from '@hamur/ui-svelte/field'
  import { play } from './_play'
</script>

<Field.Root class="field">
  <Field.Label>Session length</Field.Label>
  <DurationField.Root class="duration-box" defaultValue="PT1H30M" {...play('Root')}>
    <DurationField.Input class="duration-box-input" {...play('Input')}>
      {#snippet children({ segments })}
        {#each segments as segment (segment.index)}
          <DurationField.Segment {segment} class="duration-box-segment" {...play('Segment')} />
        {/each}
      {/snippet}
    </DurationField.Input>
    <DurationField.Clear class="duration-box-clear" {...play('Clear')}>×</DurationField.Clear>
  </DurationField.Root>
</Field.Root>
