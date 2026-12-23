<script setup lang="ts">
import { ref } from 'vue'
import { AvailabilityGrid, addAvailabilityRanges } from '@hamur/ui-vue/availability-grid'
import type { AvailabilityPaintMode, AvailabilityRange } from '@hamur/ui-vue/availability-grid'
import { Toggle } from '@hamur/ui-vue/toggle'
import { ToggleGroup } from '@hamur/ui-vue/toggle-group'

function copyMonday(value: readonly AvailabilityRange[]) {
  const monday = value.filter((painted) => painted.day === 1)
  const rest = value.filter((painted) => ![2, 3, 4, 5].includes(painted.day as number))
  return addAvailabilityRanges(
    rest,
    ([2, 3, 4, 5] as const).flatMap((day) => monday.map((painted) => ({ ...painted, day }))),
  )
}

const lunch = (_day: unknown, time: string) => time === '12:00' || time === '12:30'

const value = ref<readonly AvailabilityRange[]>([{ day: 1, start: '09:00', end: '12:00' }])
const brush = ref<AvailabilityPaintMode>('auto')
</script>

<template>
  <div class="availability-stack">
    <ToggleGroup
      class="availability-brush"
      aria-label="Brush"
      :value="[brush]"
      @value-change="(next: string[]) => next[0] && (brush = next[0] as AvailabilityPaintMode)"
    >
      <Toggle class="toggle" value="auto">Auto</Toggle>
      <Toggle class="toggle" value="add">Paint</Toggle>
      <Toggle class="toggle" value="remove">Erase</Toggle>
    </ToggleGroup>
    <AvailabilityGrid.Root
      class="availability"
      :days="[1, 2, 3, 4, 5]"
      min-time="09:00"
      max-time="17:00"
      :is-slot-unavailable="lunch"
      :paint-mode="brush"
      :value="value"
      :labels="{ grid: 'Office hours' }"
      @value-change="(next: AvailabilityRange[]) => (value = next)"
    >
      <AvailabilityGrid.Grid v-slot="layout" class="availability-table">
        <AvailabilityGrid.GridHeader>
          <AvailabilityGrid.GridRow>
            <td />
            <AvailabilityGrid.DayHeader v-for="day in layout.days" :key="day.day" :day="day.day" />
          </AvailabilityGrid.GridRow>
        </AvailabilityGrid.GridHeader>
        <AvailabilityGrid.GridBody>
          <AvailabilityGrid.GridRow v-for="row in layout.rows" :key="row.time">
            <AvailabilityGrid.TimeHeader :time="row.time" />
            <AvailabilityGrid.Cell
              v-for="day in layout.days"
              :key="day.day"
              :day="day.day"
              :time="row.time"
            />
          </AvailabilityGrid.GridRow>
        </AvailabilityGrid.GridBody>
      </AvailabilityGrid.Grid>
    </AvailabilityGrid.Root>
    <div class="row">
      <button type="button" class="button" @click="value = copyMonday(value)">
        Copy Monday to the week
      </button>
      <button type="button" class="button" @click="value = []">Clear</button>
    </div>
  </div>
</template>
