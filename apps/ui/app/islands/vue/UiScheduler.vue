<script setup lang="ts">
import { ref } from 'vue'
import type { SchedulerEventChange, SchedulerEventData } from '@hamur/ui-vue/scheduler'
import {
  Scheduler,
  SchedulerEvent,
  SchedulerGrid,
  SchedulerGridBody,
  SchedulerGridHeader,
  SchedulerGridRow,
  SchedulerHeaderCell,
  SchedulerHeading,
  SchedulerMoveHandle,
  SchedulerNextButton,
  SchedulerNowIndicator,
  SchedulerPlaceholder,
  SchedulerPrevButton,
  SchedulerResizeHandle,
  SchedulerRowHeader,
  SchedulerSlot,
  SchedulerTodayButton,
} from '@hamur/ui/vue/scheduler'

const events = ref<SchedulerEventData[]>([
  { id: 'planning', title: 'Planning', start: '2026-11-09T10:00', end: '2026-11-09T11:30' },
  { id: 'review', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Team lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
  { id: 'one-on-one', title: '1:1', start: '2026-11-12T14:00', end: '2026-11-12T14:30' },
  { id: 'offsite', title: 'Offsite', start: '2026-11-13', end: '2026-11-14', allDay: true },
])

function move(change: SchedulerEventChange) {
  events.value = events.value.map((e) =>
    e.id === change.id ? { ...e, start: change.start, end: change.end } : e,
  )
}

const eventOf = (id: string) => events.value.find((e) => e.id === id)!
</script>

<template>
  <Scheduler
    view="workWeek"
    default-date="2026-11-10"
    min-time="08:00"
    max-time="18:00"
    scroll-to-time="09:00"
    :events="events"
    class="w-4xl max-w-full [--scheduler-gutter:5rem]"
    @event-change="move"
  >
    <div class="flex items-center gap-2">
      <SchedulerHeading class="me-auto" />
      <SchedulerPrevButton />
      <SchedulerTodayButton>Today</SchedulerTodayButton>
      <SchedulerNextButton />
    </div>
    <SchedulerGrid v-slot="grid" class="max-h-96">
      <SchedulerGridHeader class="min-w-4xl">
        <SchedulerGridRow>
          <SchedulerHeaderCell aria-label="Time" />
          <SchedulerHeaderCell v-for="day in grid.days" :key="day.date" :date="day.date" />
        </SchedulerGridRow>
        <SchedulerGridRow>
          <SchedulerRowHeader />
          <SchedulerSlot v-for="cell in grid.allDay" :key="cell.date" :date="cell.date">
            <SchedulerEvent
              v-for="segment in cell.events"
              :key="segment.id"
              :event="eventOf(segment.id)"
              :segment="segment"
            >
              {{ eventOf(segment.id).title }}
            </SchedulerEvent>
            <SchedulerPlaceholder v-if="grid.placeholder?.slot === cell.date" />
          </SchedulerSlot>
        </SchedulerGridRow>
      </SchedulerGridHeader>
      <SchedulerGridBody class="min-w-4xl">
        <SchedulerGridRow v-for="(row, rowIndex) in grid.rows" :key="row.time">
          <SchedulerRowHeader :time="row.hourStart ? row.time : undefined" />
          <SchedulerSlot
            v-for="(slot, dayIndex) in row.slots"
            :key="slot.start"
            :start="slot.start"
          >
            <template v-for="segment in slot.events" :key="segment.id">
              <SchedulerEvent :event="eventOf(segment.id)" :segment="segment">
                {{ eventOf(segment.id).title }}
              </SchedulerEvent>
              <SchedulerMoveHandle :event="eventOf(segment.id)" :segment="segment" />
              <SchedulerResizeHandle :event="eventOf(segment.id)" :segment="segment" edge="start" />
              <SchedulerResizeHandle :event="eventOf(segment.id)" :segment="segment" edge="end" />
            </template>
            <SchedulerPlaceholder v-if="grid.placeholder?.slot === slot.start" />
            <SchedulerNowIndicator
              v-if="rowIndex === 0 && grid.now?.date === grid.days[dayIndex].date"
            />
          </SchedulerSlot>
        </SchedulerGridRow>
      </SchedulerGridBody>
    </SchedulerGrid>
  </Scheduler>
</template>
