<script setup lang="ts">
import { h, onMounted, shallowRef } from 'vue'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@hamur/ui/vue/chart'

const marks = shallowRef<typeof import('@hamur/ui/vue/chart/chart-unovis.client')>()
onMounted(async () => {
  marks.value = await import('@hamur/ui/vue/chart/chart-unovis.client')
})

type Datum = { month: string; desktop: number; mobile: number }

const data: Datum[] = [
  { month: 'January', desktop: 186, mobile: 80 },
  { month: 'February', desktop: 305, mobile: 200 },
  { month: 'March', desktop: 237, mobile: 120 },
  { month: 'April', desktop: 73, mobile: 190 },
  { month: 'May', desktop: 209, mobile: 130 },
  { month: 'June', desktop: 214, mobile: 140 },
]

const config = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { label: 'Mobile', color: 'var(--chart-2)' },
} satisfies ChartConfig

const x = (_: Datum, i: number) => i
const y = [(d: Datum) => d.desktop, (d: Datum) => d.mobile]
const month = (i: number | Date) => data[Number(i)].month.slice(0, 3)
</script>

<template>
  <ChartContainer v-if="marks" :config="config" :data="data" index="month" class="min-h-48 w-full max-w-md">
    <marks.VisGroupedBar :x="x" :y="y" :color="['var(--color-desktop)', 'var(--color-mobile)']" />
    <marks.VisAxis type="x" :tick-values="data.map((_, i) => i)" :tick-format="month" />
    <marks.VisAxis type="y" />
    <ChartTooltip :content="h(ChartTooltipContent, { indicator: 'dashed' })" />
    <ChartLegend :content="h(ChartLegendContent)" />
  </ChartContainer>
</template>
