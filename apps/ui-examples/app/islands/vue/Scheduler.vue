<script setup lang="ts">
import { ref } from 'vue'
import {
  Scheduler,
  type SchedulerEventChange,
  type SchedulerEventData,
  type SchedulerView,
} from '@hamur/ui-vue/scheduler'
import { Toggle } from '@hamur/ui-vue/toggle'
import { ToggleGroup } from '@hamur/ui-vue/toggle-group'
import { play } from './_play'

const events = ref<SchedulerEventData[]>([
  { id: 'gym', title: 'Gym', start: '2026-11-09T08:00', end: '2026-11-09T09:00' },
  { id: 'design', title: 'Design review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:30', end: '2026-11-10T10:00' },
  { id: 'lunch', title: 'Lunch', start: '2026-11-11T12:00', end: '2026-11-11T13:00' },
  { id: 'one-on-one', title: '1:1', start: '2026-11-12T11:00', end: '2026-11-12T11:30' },
  { id: 'offsite', title: 'Team offsite', start: '2026-11-13', end: '2026-11-14', allDay: true },
])
const find = (id: string) => events.value.find((event) => event.id === id)!
const onEventChange = (change: SchedulerEventChange) => {
  events.value = events.value.map((event) =>
    event.id === change.id ? { ...event, start: change.start, end: change.end } : event,
  )
}
const view = ref<SchedulerView>('week')
const setView = (next: string[]) => {
  if (next[0]) view.value = next[0] as SchedulerView
}
</script>

<template>
  <Scheduler.Root
    class="scheduler"
    :view="view"
    :events="events"
    locale="en-US"
    today="2026-11-10"
    now="2026-11-10T10:40"
    default-date="2026-11-10"
    min-time="08:00"
    max-time="15:00"
    v-bind="play('Root')"
    @event-change="onEventChange"
  >
    <div class="scheduler-toolbar">
      <Scheduler.PrevButton class="button button-square" v-bind="play('PrevButton')">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
          <path d="m15 18-6-6 6-6" />
        </svg>
      </Scheduler.PrevButton>
      <Scheduler.TodayButton class="button" v-bind="play('TodayButton')"
        >Today</Scheduler.TodayButton
      >
      <Scheduler.NextButton class="button button-square" v-bind="play('NextButton')">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
          <path d="m9 18 6-6-6-6" />
        </svg>
      </Scheduler.NextButton>
      <Scheduler.Heading class="scheduler-heading" v-bind="play('Heading')" />
      <ToggleGroup class="toggle-group" aria-label="View" :value="[view]" @value-change="setView">
        <Toggle class="toggle" value="day">Day</Toggle>
        <Toggle class="toggle" value="workWeek">Work week</Toggle>
        <Toggle class="toggle" value="week">Week</Toggle>
      </ToggleGroup>
    </div>
    <Scheduler.Grid class="scheduler-grid" v-slot="grid" v-bind="play('Grid')">
      <Scheduler.GridHeader v-bind="play('GridHeader')">
        <Scheduler.GridRow class="scheduler-row" v-bind="play('GridRow')">
          <Scheduler.HeaderCell v-bind="play('HeaderCell')" class="scheduler-header-cell" />
          <Scheduler.HeaderCell
            v-for="day in grid.days"
            :key="day.date"
            :date="day.date"
            class="scheduler-header-cell"
            v-bind="play('HeaderCell')"
          />
        </Scheduler.GridRow>
        <Scheduler.GridRow v-bind="play('GridRow')" class="scheduler-row">
          <Scheduler.RowHeader class="scheduler-row-header" v-bind="play('RowHeader')" />
          <Scheduler.Slot
            v-bind="play('Slot')"
            v-for="cell in grid.allDay"
            :key="cell.date"
            :date="cell.date"
            class="scheduler-slot scheduler-all-day"
          >
            <Scheduler.Event
              v-bind="play('Event')"
              v-for="segment in cell.events"
              :key="`${segment.id}@${segment.date}`"
              :event="find(segment.id)"
              :segment="segment"
              class="scheduler-event"
            >
              {{ find(segment.id).title }}
            </Scheduler.Event>
          </Scheduler.Slot>
        </Scheduler.GridRow>
      </Scheduler.GridHeader>
      <Scheduler.GridBody v-bind="play('GridBody')">
        <Scheduler.GridRow
          v-bind="play('GridRow')"
          v-for="(row, rowIndex) in grid.rows"
          :key="row.time"
          class="scheduler-row"
        >
          <Scheduler.RowHeader
            v-bind="play('RowHeader')"
            :time="row.hourStart ? row.time : undefined"
            class="scheduler-row-header"
          />
          <Scheduler.Slot
            v-for="(slot, dayIndex) in row.slots"
            :key="slot.start"
            :start="slot.start"
            class="scheduler-slot"
            v-bind="play('Slot')"
          >
            <Scheduler.Event
              v-for="segment in slot.events"
              :key="`${segment.id}@${segment.date}`"
              :event="find(segment.id)"
              :segment="segment"
              class="scheduler-event"
              v-bind="play('Event')"
            >
              {{ find(segment.id).title }}
            </Scheduler.Event>
            <Scheduler.Placeholder
              v-bind="play('Placeholder')"
              v-if="grid.placeholder?.slot === slot.start"
              class="scheduler-placeholder"
            />
            <Scheduler.NowIndicator
              v-if="rowIndex === 0 && grid.now?.date === grid.days[dayIndex].date"
              class="scheduler-now"
              v-bind="play('NowIndicator')"
            />
          </Scheduler.Slot>
        </Scheduler.GridRow>
      </Scheduler.GridBody>
    </Scheduler.Grid>
  </Scheduler.Root>
</template>
