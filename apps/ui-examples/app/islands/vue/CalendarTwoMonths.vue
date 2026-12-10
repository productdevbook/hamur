<script setup lang="ts">
import { Calendar } from '@hamur/ui-vue/calendar'
</script>

<template>
  <Calendar.Root
    class="calendar"
    aria-label="Departure"
    locale="en-US"
    today="2026-11-07"
    :visible-months="2"
    default-value="2026-11-20"
  >
    <div class="calendar-header">
      <Calendar.PrevButton class="calendar-nav">‹</Calendar.PrevButton>
      <Calendar.NextButton class="calendar-nav">›</Calendar.NextButton>
    </div>
    <div class="calendar-months">
      <div v-for="offset in [0, 1]" :key="offset" class="calendar-month">
        <Calendar.Heading :offset="offset" class="calendar-heading" />
        <Calendar.Grid :offset="offset" class="calendar-grid" v-slot="{ weekdays, weeks }">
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
      </div>
    </div>
  </Calendar.Root>
</template>
