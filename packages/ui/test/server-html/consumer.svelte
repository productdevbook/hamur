<script lang="ts">
  import { ChartContainer, ChartTooltip } from '../../svelte/chart/index.ts'
  import { config, data } from './data.ts'
</script>

<ChartContainer id="server" {config} {data} index="month">
  <ChartTooltip />
</ChartContainer>
