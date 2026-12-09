<script setup lang="ts">
import { ref } from 'vue'
import { Scheduler, type SchedulerEventData, type SchedulerRange } from '@hamur/ui-vue/scheduler'

const events: SchedulerEventData[] = [
  { id: 'clinic', title: 'Clinic', start: '2026-11-10T09:00', end: '2026-11-10T11:00' },
  { id: 'rounds', title: 'Rounds', start: '2026-11-12T08:00', end: '2026-11-12T09:00' },
]
const byId = new Map(events.map((event) => [event.id, event]))
// The lunch hour every day, and Friday from noon.
const isSlotUnavailable = (start: string) =>
  start.slice(11, 13) === '12' || (start.startsWith('2026-11-13') && start.slice(11) >= '12:00')
const at = (value: string) => value.replace('T', ' ')
const value = ref<SchedulerRange | null>(null)
</script>

<template>
  <div class="stack">
    <Scheduler.Root
      v-model:value="value"
      class="scheduler"
      default-view="workWeek"
      :events="events"
      :is-slot-unavailable="isSlotUnavailable"
      locale="en-US"
      today="2026-11-10"
      now="2026-11-10T08:20"
      default-date="2026-11-10"
      min-time="08:00"
      max-time="14:00"
    >
      <Scheduler.Grid class="scheduler-grid" aria-label="Book an appointment" v-slot="grid">
        <Scheduler.GridHeader>
          <Scheduler.GridRow class="scheduler-row">
            <Scheduler.HeaderCell class="scheduler-header-cell" />
            <Scheduler.HeaderCell
              v-for="day in grid.days"
              :key="day.date"
              :date="day.date"
              class="scheduler-header-cell"
            />
          </Scheduler.GridRow>
        </Scheduler.GridHeader>
        <Scheduler.GridBody>
          <Scheduler.GridRow v-for="row in grid.rows" :key="row.time" class="scheduler-row">
            <Scheduler.RowHeader
              :time="row.hourStart ? row.time : undefined"
              class="scheduler-row-header"
            />
            <Scheduler.Slot
              v-for="slot in row.slots"
              :key="slot.start"
              :start="slot.start"
              class="scheduler-slot"
            >
              <Scheduler.Event
                v-for="segment in slot.events"
                :key="`${segment.id}@${segment.date}`"
                :event="byId.get(segment.id)!"
                :segment="segment"
                class="scheduler-event"
              >
                {{ byId.get(segment.id)!.title }}
              </Scheduler.Event>
              <Scheduler.Placeholder
                v-if="grid.placeholder?.slot === slot.start"
                class="scheduler-placeholder"
              />
            </Scheduler.Slot>
          </Scheduler.GridRow>
        </Scheduler.GridBody>
      </Scheduler.Grid>
    </Scheduler.Root>
    <p class="muted scheduler-log">
      {{ value ? `Selected ${at(value.start)} to ${at(value.end)}` : 'Nothing selected' }}
    </p>
  </div>
</template>
