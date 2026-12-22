<script lang="ts">
  import { GroupedBar } from '@unovis/ts'
  import { ChartContainer, type ChartConfig } from '@hamur/ui/svelte/chart/index.js'

  type Datum = { month: string; desktop: number }

  const data: Datum[] = [{ month: 'January', desktop: 186 }]
  const config = { desktop: { label: 'Desktop', color: '#2563eb' } } satisfies ChartConfig
  const bars = new GroupedBar<Datum>({ x: (_, i) => i, y: (d) => d.desktop })
</script>

<p>marker-only-svelte</p>
<ChartContainer {config} {data} index="month" components={[bars]} />
