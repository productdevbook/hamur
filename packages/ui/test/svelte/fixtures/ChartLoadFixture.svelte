<script lang="ts">
  import { ChartContainer } from '../../../svelte/chart'

  let { onLoadError }: { onLoadError?: (error: unknown) => void } = $props()
</script>

<ChartContainer
  config={{ desktop: { label: 'Desktop', color: 'var(--chart-1)' } }}
  data={[{ month: 'January', desktop: 186 }]}
  index="month"
  {onLoadError}
/>
