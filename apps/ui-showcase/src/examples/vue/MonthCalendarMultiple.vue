<script setup lang="ts">
import { ref } from 'vue'
import { MonthCalendar } from '@hamur/ui-vue/month-calendar'

const value = ref<string[]>(['2026-03', '2026-06'])
</script>

<template>
  <div class="stack">
    <MonthCalendar.Root
      class="calendar"
      aria-label="Payout months"
      locale="en-US"
      today="2026-11-07"
      multiple
      :max-selected="4"
      :default-value="['2026-03', '2026-06']"
      @value-change="(next: string[]) => (value = next)"
    >
      <div class="calendar-header">
        <MonthCalendar.PrevButton class="calendar-nav">‹</MonthCalendar.PrevButton>
        <MonthCalendar.Heading class="calendar-heading" />
        <MonthCalendar.NextButton class="calendar-nav">›</MonthCalendar.NextButton>
      </div>
      <MonthCalendar.MonthGrid class="calendar-grid" v-slot="{ rows }">
        <MonthCalendar.GridBody>
          <MonthCalendar.GridRow v-for="(row, index) in rows" :key="index">
            <MonthCalendar.Cell
              v-for="cell in row"
              :key="cell.month"
              :month="cell.month"
              class="calendar-cell calendar-period-cell"
            >
              <MonthCalendar.Month class="calendar-period" />
            </MonthCalendar.Cell>
          </MonthCalendar.GridRow>
        </MonthCalendar.GridBody>
      </MonthCalendar.MonthGrid>
    </MonthCalendar.Root>
    <p class="muted">Selected ({{ value.length }} of 4): {{ value.join(', ') || 'none' }}</p>
  </div>
</template>
