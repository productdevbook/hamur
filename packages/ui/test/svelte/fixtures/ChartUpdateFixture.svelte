<script lang="ts">
  import { GroupedBar } from '@unovis/ts'
  import { ChartContainer } from '../../../svelte/chart'
  import { config, data, type Datum } from './ChartBarFixture.svelte'

  // The chart's data, cut to two months or reversed by the buttons: the plot follows without a new
  // container.
  let rows = $state(data)

  const bars = new GroupedBar<Datum>({
    x: (_, i) => i,
    // No transitions: jsdom cannot interpolate SVG transforms.
    duration: 0,
    y: [(d) => d.desktop, (d) => d.mobile],
    color: ['var(--color-desktop)', 'var(--color-mobile)'],
  })
</script>

<button type="button" data-testid="cut" onclick={() => (rows = data.slice(0, 2))}>Cut</button>
<button type="button" data-testid="reverse" onclick={() => (rows = data.toReversed())}>
  Reverse
</button>
<ChartContainer {config} data={rows} index="month" components={[bars]} />
