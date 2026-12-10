<script lang="ts">
  import { ChartLegend, ChartLegendContent } from '../../../svelte/chart'
  import ChartBarFixture from './ChartBarFixture.svelte'
</script>

{#snippet legend()}
  <ChartLegend verticalAlign="top">
    {#snippet content(props)}
      <ChartLegendContent {...props} class="mt-7" />
    {/snippet}
  </ChartLegend>
{/snippet}

<ChartBarFixture {legend} />
