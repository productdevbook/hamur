<script setup lang="ts">
import { h } from 'vue'
import { VisAxis, VisGroupedBar } from '@unovis/vue'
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
  <ChartContainer :config="config" :data="data" index="month" class="min-h-48 w-full max-w-md">
    <VisGroupedBar :x="x" :y="y" :color="['var(--color-desktop)', 'var(--color-mobile)']" />
    <VisAxis type="x" :tick-values="data.map((_, i) => i)" :tick-format="month" />
    <VisAxis type="y" />
    <ChartTooltip :content="h(ChartTooltipContent, { indicator: 'dashed' })" />
    <ChartLegend :content="h(ChartLegendContent)" />
  </ChartContainer>
</template>
