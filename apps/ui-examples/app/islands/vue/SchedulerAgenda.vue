<script setup lang="ts">
import { ref } from 'vue'
import { Scheduler, type SchedulerEventData } from '@hamur/ui-vue/scheduler'

const events: SchedulerEventData[] = [
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Lunch with Ana', start: '2026-11-10T12:00', end: '2026-11-10T13:00' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-12', end: '2026-11-13', allDay: true },
  { id: 'brunch', title: 'Brunch', start: '2026-11-14T11:00', end: '2026-11-14T12:00' },
]
const byId = new Map(events.map((event) => [event.id, event]))
const time = (segment: { allDay: boolean; start: string; end: string }) =>
  segment.allDay ? 'All day' : `${segment.start.slice(11)} to ${segment.end.slice(11)}`
const opened = ref('Nothing opened yet.')
</script>

<template>
  <div class="stack">
    <Scheduler.Root
      class="scheduler"
      default-view="agenda"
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
      <Scheduler.Agenda class="scheduler-agenda" v-slot="agenda">
        <Scheduler.AgendaDay
          v-for="day in agenda.days.filter((entry) => entry.events.length > 0)"
          :key="day.date"
          :date="day.date"
          class="scheduler-agenda-day"
        >
          <Scheduler.AgendaHeading class="scheduler-agenda-heading" />
          <Scheduler.Event
            v-for="segment in day.events"
            :key="`${segment.id}@${segment.date}`"
            :event="byId.get(segment.id)!"
            :segment="segment"
            class="scheduler-event"
            @action="opened = `Opened ${byId.get(segment.id)!.title}`"
          >
            <span class="scheduler-event-time">{{ time(segment) }}</span>
            {{ byId.get(segment.id)!.title }}
          </Scheduler.Event>
        </Scheduler.AgendaDay>
        <Scheduler.Empty class="muted">No events in these days.</Scheduler.Empty>
      </Scheduler.Agenda>
    </Scheduler.Root>
    <p class="muted scheduler-log">{{ opened }}</p>
  </div>
</template>
