<script setup lang="ts">
import { ref } from 'vue'
import { AvailabilityGrid } from '@hamur/ui-vue/availability-grid'
import type { AvailabilityRange } from '@hamur/ui-vue/availability-grid'

function hoursOf(value: readonly AvailabilityRange[]) {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
  return value.reduce((sum, painted) => sum + minutes(painted.end) - minutes(painted.start), 0) / 60
}

const value = ref<readonly AvailabilityRange[]>([
  { day: 1, start: '09:00', end: '12:00' },
  { day: 1, start: '13:00', end: '17:00' },
  { day: 3, start: '10:00', end: '16:00' },
])
</script>

<template>
  <div class="availability-stack">
    <AvailabilityGrid.Root
      class="availability"
      :days="[1, 2, 3, 4, 5]"
      min-time="08:00"
      max-time="18:00"
      :value="value"
      :labels="{ grid: 'Working hours' }"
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
    <p class="muted">{{ hoursOf(value) }} hours a week</p>
  </div>
</template>
