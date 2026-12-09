<script setup lang="ts">
import { Calendar } from '@hamur/ui-vue/calendar'
import { play } from '../play'
</script>

<template>
  <Calendar.Root
    class="calendar"
    aria-label="Delivery date"
    locale="en-US"
    today="2026-11-07"
    default-value="2026-11-12"
    v-bind="play('Root')"
  >
    <div class="calendar-header">
      <Calendar.PrevButton class="calendar-nav" v-bind="play('PrevButton')">‹</Calendar.PrevButton>
      <Calendar.Heading class="calendar-heading" v-bind="play('Heading')" />
      <Calendar.NextButton class="calendar-nav" v-bind="play('NextButton')">›</Calendar.NextButton>
    </div>
    <Calendar.Grid class="calendar-grid" v-slot="{ weekdays, weeks }" v-bind="play('Grid')">
      <Calendar.GridHeader v-bind="play('GridHeader')">
        <Calendar.GridRow v-bind="play('GridRow')">
          <Calendar.HeaderCell
            v-for="weekday in weekdays"
            :key="weekday.index"
            :weekday="weekday.index"
            class="calendar-weekday"
            v-bind="play('HeaderCell')"
          />
        </Calendar.GridRow>
      </Calendar.GridHeader>
      <Calendar.GridBody v-bind="play('GridBody')">
        <Calendar.GridRow v-for="(week, index) in weeks" :key="index" v-bind="play('GridRow')">
          <Calendar.Cell
            v-for="day in week"
            :key="day.date"
            :date="day.date"
            class="calendar-cell"
            v-bind="play('Cell')"
          >
            <Calendar.Day class="calendar-day" v-bind="play('Day')" />
          </Calendar.Cell>
        </Calendar.GridRow>
      </Calendar.GridBody>
    </Calendar.Grid>
  </Calendar.Root>
</template>
