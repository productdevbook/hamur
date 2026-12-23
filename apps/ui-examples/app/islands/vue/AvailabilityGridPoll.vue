<script setup lang="ts">
import { AvailabilityGrid } from '@hamur/ui-vue/availability-grid'
import type { AvailabilityResponse } from '@hamur/ui-vue/availability-grid'

const days = ['2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12'] as const

const responses: AvailabilityResponse[] = [
  {
    id: 'ada',
    label: 'Ada',
    value: [
      { day: '2026-03-09', start: '09:00', end: '13:00' },
      { day: '2026-03-10', start: '13:00', end: '17:00' },
      { day: '2026-03-12', start: '10:00', end: '16:00' },
    ],
  },
  {
    id: 'ben',
    label: 'Ben',
    value: [
      { day: '2026-03-09', start: '11:00', end: '15:00' },
      { day: '2026-03-11', start: '09:00', end: '12:00' },
      { day: '2026-03-12', start: '12:00', end: '17:00' },
    ],
  },
  {
    id: 'cem',
    label: 'Cem',
    value: [
      { day: '2026-03-09', start: '10:00', end: '12:00' },
      { day: '2026-03-10', start: '14:00', end: '16:00' },
      { day: '2026-03-12', start: '13:00', end: '15:00' },
    ],
  },
  {
    id: 'dee',
    label: 'Dee',
    value: [
      { day: '2026-03-11', start: '10:00', end: '14:00' },
      { day: '2026-03-12', start: '13:00', end: '17:00' },
    ],
  },
  {
    id: 'eve',
    label: 'Eve',
    value: [{ day: '2026-03-12', start: '15:00', end: '17:00' }],
  },
]
</script>

<template>
  <div class="availability-stack">
    <AvailabilityGrid.Root
      class="availability"
      :days="days"
      min-time="09:00"
      max-time="17:00"
      :slot-duration="60"
      :responses="responses"
      read-only
      :labels="{ grid: 'Team meeting' }"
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
      <div class="availability-footer">
        <AvailabilityGrid.ActiveCell class="availability-active" />
        <AvailabilityGrid.Legend class="availability-legend">
          <AvailabilityGrid.LegendItem
            v-for="level in [0, 1, 2, 3, 4]"
            :key="level"
            :level="level"
            class="availability-level"
          />
        </AvailabilityGrid.Legend>
      </div>
    </AvailabilityGrid.Root>
  </div>
</template>
