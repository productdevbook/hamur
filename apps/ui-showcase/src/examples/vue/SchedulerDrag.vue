<script setup lang="ts">
import { ref } from 'vue'
import { Scheduler, type SchedulerEventChange, type SchedulerEventData } from '@hamur/ui-vue/scheduler'

const events = ref<SchedulerEventData[]>([
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'focus', title: 'Focus time', start: '2026-11-11T10:00', end: '2026-11-11T12:00' },
  { id: 'retro', title: 'Retro', start: '2026-11-12T11:00', end: '2026-11-12T12:00' },
])
const log = ref('Drag an event, or a handle at its edge.')
const find = (id: string) => events.value.find((event) => event.id === id)!
const at = (value: string) => value.replace('T', ' ')
const onEventChange = (change: SchedulerEventChange) => {
  const title = find(change.id).title
  events.value = events.value.map((event) =>
    event.id === change.id ? { ...event, start: change.start, end: change.end } : event,
  )
  log.value = `${title}: ${at(change.start)} to ${at(change.end)}`
}
</script>

<template>
  <div class="stack">
    <Scheduler.Root
      class="scheduler"
      default-view="workWeek"
      :events="events"
      locale="en-US"
      today="2026-11-10"
      now="2026-11-10T08:20"
      default-date="2026-11-10"
      min-time="08:00"
      max-time="13:00"
      @event-change="onEventChange"
    >
      <Scheduler.Grid class="scheduler-grid" aria-label="Team week" v-slot="grid">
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
              <template v-for="segment in slot.events" :key="`${segment.id}@${segment.date}`">
                <Scheduler.Event
                  :event="find(segment.id)"
                  :segment="segment"
                  class="scheduler-event"
                >
                  {{ find(segment.id).title }}
                </Scheduler.Event>
                <Scheduler.MoveHandle
                  :event="find(segment.id)"
                  :segment="segment"
                  class="scheduler-handle scheduler-move"
                />
                <Scheduler.ResizeHandle
                  :event="find(segment.id)"
                  :segment="segment"
                  edge="start"
                  class="scheduler-handle scheduler-resize"
                />
                <Scheduler.ResizeHandle
                  :event="find(segment.id)"
                  :segment="segment"
                  edge="end"
                  class="scheduler-handle scheduler-resize"
                />
              </template>
              <Scheduler.Placeholder
                v-if="grid.placeholder?.slot === slot.start"
                class="scheduler-placeholder"
              />
            </Scheduler.Slot>
          </Scheduler.GridRow>
        </Scheduler.GridBody>
      </Scheduler.Grid>
    </Scheduler.Root>
    <p class="muted scheduler-log">{{ log }}</p>
  </div>
</template>
