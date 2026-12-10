<script lang="ts">
  import { YearField } from '../../../src/year-field'
</script>

<!-- An empty field with a children snippet: no clock is read during the render. -->
<YearField.Root aria-label="Year" max="2030">
  <YearField.Input>
    {#snippet children({ segments })}
      {#each segments as segment (segment.index)}
        <YearField.Segment {segment} />
      {/each}
    {/snippet}
  </YearField.Input>
</YearField.Root>
