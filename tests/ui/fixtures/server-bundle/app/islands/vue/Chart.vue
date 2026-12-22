<script setup lang="ts">
import { VisGroupedBar } from '@unovis/vue'
import { ChartContainer, type ChartConfig } from '@hamur/ui/vue/chart'

type Datum = { month: string; desktop: number }

const data: Datum[] = [{ month: 'January', desktop: 186 }]
const config = { desktop: { label: 'Desktop', color: '#2563eb' } } satisfies ChartConfig
const x = (_: Datum, i: number) => i
const y = (d: Datum) => d.desktop
</script>

<template>
  <p>marker-only-vue</p>
  <ChartContainer :config="config" :data="data" index="month">
    <VisGroupedBar :x="x" :y="y" />
  </ChartContainer>
</template>
