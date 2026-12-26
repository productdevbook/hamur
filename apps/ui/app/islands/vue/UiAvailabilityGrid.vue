<script setup lang="ts">
import {
  AvailabilityGrid,
  AvailabilityGridCell,
  AvailabilityGridDayHeader,
  AvailabilityGridGrid,
  AvailabilityGridGridBody,
  AvailabilityGridGridHeader,
  AvailabilityGridGridRow,
  AvailabilityGridTimeHeader,
} from '@hamur/ui/vue/availability-grid'
const days = [1, 2, 3] as const
const hours = [{ day: 1, start: '09:00', end: '11:00' }] as const
const labels = { grid: 'Working hours' }
const blocked = (day: number | string, time: string) => day === 2 && time === '10:00'
</script>

<template>
  <AvailabilityGrid
    :days="days"
    min-time="09:00"
    max-time="12:00"
    :slot-duration="60"
    :default-value="hours"
    :is-slot-unavailable="blocked"
    :labels="labels"
  >
    <AvailabilityGridGrid v-slot="layout">
      <AvailabilityGridGridHeader>
        <AvailabilityGridGridRow>
          <td />
          <AvailabilityGridDayHeader v-for="day in layout.days" :key="day.day" :day="day.day" />
        </AvailabilityGridGridRow>
      </AvailabilityGridGridHeader>
      <AvailabilityGridGridBody>
        <AvailabilityGridGridRow v-for="row in layout.rows" :key="row.time">
          <AvailabilityGridTimeHeader :time="row.time" />
          <AvailabilityGridCell
            v-for="day in layout.days"
            :key="day.day"
            :day="day.day"
            :time="row.time"
          />
        </AvailabilityGridGridRow>
      </AvailabilityGridGridBody>
    </AvailabilityGridGrid>
  </AvailabilityGrid>
</template>
