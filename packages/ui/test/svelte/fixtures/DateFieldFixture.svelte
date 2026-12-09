<script lang="ts">
  import { DateField, DateFieldClear, DateFieldInput, DateFieldSegment } from '../../../svelte/date-field'

  let { custom = false, class: className }: { custom?: boolean; class?: string } = $props()
</script>

<DateField aria-label="When" class={className} locale="en-US" today="2026-11-07" defaultValue="2026-11-07">
  {#if custom}
    <DateFieldInput>
      {#snippet children({ segments })}
        {#each segments as segment (segment.index)}
          <DateFieldSegment {segment} class="mt-7" />
        {/each}
      {/snippet}
    </DateFieldInput>
  {:else}
    <DateFieldInput />
  {/if}
  <DateFieldClear />
</DateField>
