<script lang="ts">
  import { DurationField } from '../../../src/duration-field'
</script>

<DurationField.Root aria-label="Length" name="length" defaultValue="PT1H30M">
  <DurationField.Input>
    {#snippet children({ segments })}
      {#each segments as segment (segment.index)}
        <DurationField.Segment {segment} />
      {/each}
    {/snippet}
  </DurationField.Input>
</DurationField.Root>
