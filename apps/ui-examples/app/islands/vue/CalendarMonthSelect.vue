<script setup lang="ts">
import { computed, ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'
import { Select } from '@hamur/ui-vue/select'

type Month = `${number}-${number}`
const years = Calendar.getYearOptions('en-US', '2016', '2036')
const month = ref<Month>('2026-11')
const year = computed(() => month.value.split('-')[0] as `${number}`)
const months = computed(() => Calendar.getMonthOptions('en-US', year.value))
function onYearChange(next: string | null) {
  if (next) month.value = `${next}-${month.value.split('-')[1]}` as Month
}
</script>

<template>
  <div class="stack">
    <div class="calendar-selects">
      <label class="field">
        Month
        <select v-model="month" class="input">
          <option
            v-for="option in months"
            :key="option.value"
            :value="option.value"
            :disabled="option.disabled"
          >
            {{ option.label }}
          </option>
        </select>
      </label>
      <Select.Root :items="years" :value="year" @value-change="onYearChange">
        <div class="field">
          <Select.Label class="select-label">Year</Select.Label>
          <Select.Trigger class="select">
            <Select.Value class="select-value" />
            <Select.Icon class="select-icon" />
          </Select.Trigger>
        </div>
        <Select.Portal>
          <Select.Positioner class="select-positioner" :side-offset="6">
            <Select.Popup class="select-popup">
              <Select.List class="select-list">
                <Select.Item
                  v-for="option in years"
                  :key="option.value"
                  :value="option.value"
                  class="select-item"
                >
                  <Select.ItemIndicator class="select-item-indicator">✓</Select.ItemIndicator>
                  <Select.ItemText class="select-item-text">{{ option.label }}</Select.ItemText>
                </Select.Item>
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
    <Calendar.Root
      class="calendar"
      aria-label="Delivery date"
      locale="en-US"
      today="2026-11-07"
      :visible-month="month"
      @visible-month-change="(next: Month) => (month = next)"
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
    <p class="muted">Month: {{ month }}</p>
  </div>
</template>
