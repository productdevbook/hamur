<script setup lang="ts">
import { ref } from 'vue'
import { Scheduler, type SchedulerEventData } from '@hamur/ui-vue/scheduler'

const events: SchedulerEventData[] = [
  { id: 'kickoff', title: 'Kickoff', start: '2026-11-02T09:00', end: '2026-11-02T10:00' },
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Lunch', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
  { id: 'demo', title: 'Demo', start: '2026-11-10T16:00', end: '2026-11-10T17:00' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-12', end: '2026-11-14', allDay: true },
  { id: 'launch', title: 'Launch', start: '2026-11-19T15:00', end: '2026-11-19T16:00' },
  { id: 'party', title: 'Party', start: '2026-11-27T18:00', end: '2026-11-27T21:00' },
]
const byId = new Map(events.map((event) => [event.id, event]))
const PER_CELL = 2
const expanded = ref<string | null>(null)
const shown = <T>(date: string, list: T[]) =>
  expanded.value === date ? list : list.slice(0, PER_CELL)
</script>

<template>
  <Scheduler.Root
    class="scheduler"
    default-view="month"
    :events="events"
    locale="en-US"
    today="2026-11-10"
    now="2026-11-10T10:40"
    default-date="2026-11-10"
  >
    <div class="scheduler-toolbar">
      <Scheduler.PrevButton class="button button-square">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
          <path d="m15 18-6-6 6-6" />
        </svg>
      </Scheduler.PrevButton>
      <Scheduler.NextButton class="button button-square">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
          <path d="m9 18 6-6-6-6" />
        </svg>
      </Scheduler.NextButton>
      <Scheduler.Heading class="scheduler-heading" />
    </div>
    <Scheduler.Grid class="scheduler-grid" v-slot="grid">
      <Scheduler.GridHeader>
        <Scheduler.GridRow class="scheduler-row">
          <Scheduler.HeaderCell
            v-for="weekday in grid.weekdays"
            :key="weekday.index"
            :weekday="weekday.index"
            class="scheduler-header-cell"
          />
        </Scheduler.GridRow>
      </Scheduler.GridHeader>
      <Scheduler.GridBody>
        <Scheduler.GridRow
          v-for="week in grid.weeks"
          :key="week.days[0].date"
          class="scheduler-row"
        >
          <Scheduler.Slot
            v-for="day in week.days"
            :key="day.date"
            :date="day.date"
            class="scheduler-cell"
          >
            <span class="scheduler-cell-day">{{ Number(day.date.slice(8)) }}</span>
            <Scheduler.Event
              v-for="segment in shown(day.date, day.events)"
              :key="`${segment.id}@${segment.date}`"
              :event="byId.get(segment.id)!"
              :segment="segment"
              class="scheduler-event"
            >
              {{ byId.get(segment.id)!.title }}
            </Scheduler.Event>
            <Scheduler.MoreButton
              v-if="shown(day.date, day.events).length < day.events.length"
              :date="day.date"
              :count="day.events.length - shown(day.date, day.events).length"
              class="scheduler-more"
              @click="expanded = day.date"
            >
              +{{ day.events.length - shown(day.date, day.events).length }}
            </Scheduler.MoreButton>
          </Scheduler.Slot>
        </Scheduler.GridRow>
      </Scheduler.GridBody>
    </Scheduler.Grid>
  </Scheduler.Root>
</template>
