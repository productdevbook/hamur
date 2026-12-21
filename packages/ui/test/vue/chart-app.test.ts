import { beforeAll, describe, expect, it } from 'vitest'
import { registry } from '../../registry.ts'
import { buildRegistry } from '../../scripts/build-registry.ts'
import { importedPackages, itemAppTypeErrors, writeItemApp } from './group3-app.ts'

// The emitted Vue `chart` item (BN-327) with a bar and a line chart as the app's own component,
// type-checked with vue-tsc under the strict tsconfig of Vite's vue-ts template.
const example = `<script setup lang="ts">
import { h } from 'vue'
import { VisAxis, VisGroupedBar, VisLine } from '@unovis/vue'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'

type Datum = { month: string; desktop: number; mobile: number }

const data: Datum[] = [
  { month: 'January', desktop: 186, mobile: 80 },
  { month: 'February', desktop: 305, mobile: 200 },
]

const config = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { label: 'Mobile', theme: { light: 'oklch(0.6 0.1 250)', dark: 'oklch(0.7 0.1 250)' } },
} satisfies ChartConfig

const x = (_: Datum, i: number) => i
const month = (i: number | Date) => data[Number(i)].month
</script>

<template>
  <ChartContainer :config="config" :data="data" index="month" class="min-h-48 w-full">
    <VisGroupedBar
      :x="x"
      :y="[(d: Datum) => d.desktop, (d: Datum) => d.mobile]"
      :color="['var(--color-desktop)', 'var(--color-mobile)']"
    />
    <VisAxis type="x" :tick-values="data.map((_, i) => i)" :tick-format="month" />
    <VisAxis type="y" />
    <ChartTooltip :content="h(ChartTooltipContent, { indicator: 'dashed' })" />
    <ChartLegend vertical-align="top" :content="h(ChartLegendContent)" />
  </ChartContainer>
  <ChartContainer :config="{ desktop: config.desktop }" :data="data" index="month" :margin="{ left: 48 }">
    <VisLine :x="x" :y="(d: Datum) => d.desktop" color="var(--color-desktop)" />
    <ChartTooltip cursor="line" :content="ChartTooltipContent" />
  </ChartContainer>
</template>
`

describe('the emitted Vue chart item in a blank app', () => {
  let written: string[] = []
  beforeAll(() => {
    written = writeItemApp(registry, 'chart', { 'src/Charts.vue': example })
  })

  it('places the item folder at shadcn-vue paths, with no other item', () => {
    expect(written.toSorted()).toEqual([
      'src/components/ui/chart/ChartContainer.vue',
      'src/components/ui/chart/ChartLegend.vue',
      'src/components/ui/chart/ChartLegendContent.vue',
      'src/components/ui/chart/ChartStyle.vue',
      'src/components/ui/chart/ChartTooltip.vue',
      'src/components/ui/chart/ChartTooltipContent.vue',
      'src/components/ui/chart/chart-unovis.client.ts',
      'src/components/ui/chart/index.ts',
      'src/lib/utils.ts',
    ])
  })

  it('pins Unovis and imports no other package than it, hamur and Vue', () => {
    const item = buildRegistry({ entries: registry }).items.vue!.chart
    expect(item.dependencies).toEqual([
      '@hamur/ui-core',
      '@hamur/ui-vue',
      '@unovis/vue@1.7.1',
      '@unovis/ts@1.7.1',
    ])
    expect(importedPackages(item.files!.map((file) => file.content))).toEqual(
      new Set(['vue', '@hamur/ui-core', '@hamur/ui-vue', '@unovis/vue']),
    )
  })

  it("type-checks with a bar and a line chart under the strict tsconfig of Vite's vue-ts template", () => {
    expect(itemAppTypeErrors('chart')).toEqual([])
  }, 120_000)
})
