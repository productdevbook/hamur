<script setup lang="ts">
import { computed, ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'

const locales = [
  { locale: 'en-US', dir: 'ltr', weekStart: 'Sunday' },
  { locale: 'de-DE', dir: 'ltr', weekStart: 'Monday' },
  { locale: 'ar-EG', dir: 'rtl', weekStart: 'Saturday' },
] as const
const locale = ref<string>('ar-EG')
const monday = ref(false)
const current = computed(() => locales.find((entry) => entry.locale === locale.value)!)
</script>

<template>
  <div class="stack">
    <div class="calendar-locales" role="group" aria-label="Locale">
      <button
        v-for="entry in locales"
        :key="entry.locale"
        type="button"
        class="calendar-chip"
        :aria-pressed="entry.locale === locale"
        @click="locale = entry.locale"
      >
        {{ entry.locale }}
      </button>
    </div>
    <label class="row">
      <input v-model="monday" type="checkbox" />
      firstDayOfWeek=1 (Monday)
    </label>
    <Calendar.Root
      class="calendar"
      aria-label="Date"
      :dir="current.dir"
      :locale="locale"
      :first-day-of-week="monday ? 1 : undefined"
      today="2026-11-07"
      default-value="2026-11-12"
    >
      <div class="calendar-header">
        <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
        <Calendar.Heading class="calendar-heading" />
        <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
      </div>
      <Calendar.Grid class="calendar-grid" v-slot="{ weekdays, weeks }">
        <Calendar.GridHeader>
          <Calendar.GridRow>
            <Calendar.HeaderCell
              v-for="weekday in weekdays"
              :key="weekday.index"
              :weekday="weekday.index"
              class="calendar-weekday"
            />
          </Calendar.GridRow>
        </Calendar.GridHeader>
        <Calendar.GridBody>
          <Calendar.GridRow v-for="(week, index) in weeks" :key="index">
            <Calendar.Cell
              v-for="day in week"
              :key="day.date"
              :date="day.date"
              class="calendar-cell"
            >
              <Calendar.Day class="calendar-day" />
            </Calendar.Cell>
          </Calendar.GridRow>
        </Calendar.GridBody>
      </Calendar.Grid>
    </Calendar.Root>
    <p class="muted">
      {{ locale }}, {{ current.dir === 'rtl' ? 'right to left' : 'left to right' }}, weeks start on
      {{ monday ? 'Monday' : current.weekStart }}
    </p>
  </div>
</template>
