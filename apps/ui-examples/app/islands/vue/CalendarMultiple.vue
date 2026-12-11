<script setup lang="ts">
import { ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'

const value = ref<string[]>(['2026-11-10', '2026-11-12'])
</script>

<template>
  <div class="stack">
    <Calendar.Root
      class="calendar"
      aria-label="Workout days"
      locale="en-US"
      today="2026-11-07"
      multiple
      :max-selected="5"
      :default-value="['2026-11-10', '2026-11-12']"
      @value-change="(next: string[]) => (value = next)"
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
    <p class="muted">Selected ({{ value.length }} of 5): {{ value.join(', ') || 'none' }}</p>
  </div>
</template>
