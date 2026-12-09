<script lang="ts">
  import { TimeField } from '../../../src/time-field'
</script>

<!-- An empty field with a children snippet: no clock is read during the render. -->
<TimeField.Root aria-label="Start" granularity="second">
  <TimeField.Input>
    {#snippet children({ segments })}
      {#each segments as segment (segment.index)}
        <TimeField.Segment {segment} />
      {/each}
    {/snippet}
  </TimeField.Input>
</TimeField.Root>
