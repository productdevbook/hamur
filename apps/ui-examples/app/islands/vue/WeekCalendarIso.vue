<script setup lang="ts">
import { computed, ref } from 'vue'
import type { DateString } from '@hamur/ui-core'
import { WeekCalendar } from '@hamur/ui-vue/week-calendar'

const rules = [
  { rule: 'locale', label: 'en-US', text: 'Weeks start on Sunday; week 1 holds January 1.' },
  {
    rule: 'iso',
    label: 'ISO 8601',
    text: 'Weeks start on Monday; week 1 holds the first Thursday.',
  },
] as const
const rule = ref<'locale' | 'iso'>('iso')
const value = ref<DateString | null>('2027-01-01')
const text = computed(() => rules.find((entry) => entry.rule === rule.value)!.text)
const chosen = computed(() =>
  value.value
    ? WeekCalendar.getWeekOfDate(
        value.value,
        WeekCalendar.getWeekRule('en-US', { weekRule: rule.value }),
      )
    : null,
)
</script>

<template>
  <div class="stack">
    <div class="calendar-locales" role="group" aria-label="Week rule">
      <button
        v-for="entry in rules"
        :key="entry.rule"
        type="button"
        class="calendar-chip"
        :aria-pressed="entry.rule === rule"
        @click="rule = entry.rule"
      >
        {{ entry.label }}
      </button>
    </div>
    <p class="muted">{{ text }}</p>
    <WeekCalendar.Root
      class="calendar"
      aria-label="Billing week"
      locale="en-US"
      :week-rule="rule"
      today="2026-11-11"
      default-visible-month="2027-01"
      :value="value"
      @value-change="(next: DateString | null) => (value = next)"
    >
      <div class="calendar-header">
        <WeekCalendar.PrevButton class="calendar-nav">‹</WeekCalendar.PrevButton>
        <WeekCalendar.Heading class="calendar-heading" />
        <WeekCalendar.NextButton class="calendar-nav">›</WeekCalendar.NextButton>
      </div>
      <WeekCalendar.Grid class="calendar-grid week-calendar-grid" v-slot="{ weekdays, weeks }">
        <WeekCalendar.GridHeader>
          <WeekCalendar.GridRow>
            <WeekCalendar.WeekNumberHeaderCell class="calendar-weekday"
              >Wk</WeekCalendar.WeekNumberHeaderCell
            >
            <WeekCalendar.HeaderCell
              v-for="weekday in weekdays"
              :key="weekday.index"
              :weekday="weekday.index"
              class="calendar-weekday"
            />
          </WeekCalendar.GridRow>
        </WeekCalendar.GridHeader>
        <WeekCalendar.GridBody>
          <WeekCalendar.Row
            v-for="entry in weeks"
            :key="entry.week.start"
            :value="entry.week.start"
            class="week-calendar-row"
          >
            <WeekCalendar.WeekNumber class="week-calendar-number" />
            <WeekCalendar.Cell
              v-for="day in entry.days"
              :key="day.date"
              :date="day.date"
              class="week-calendar-cell"
            >
              <WeekCalendar.Day class="calendar-day" />
            </WeekCalendar.Cell>
          </WeekCalendar.Row>
        </WeekCalendar.GridBody>
      </WeekCalendar.Grid>
    </WeekCalendar.Root>
    <p class="muted">
      Week:
      {{
        chosen
          ? `${WeekCalendar.formatWeekString(chosen)}, ${chosen.start} to ${chosen.end}`
          : 'none'
      }}
    </p>
  </div>
</template>
