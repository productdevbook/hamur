<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { WeekCalendar } from '@hamur/ui-vue/week-calendar'

const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="week" class="field">
      <Field.Label class="calendar-label">Reporting week</Field.Label>
      <WeekCalendar.Root class="calendar" locale="en-US" today="2026-11-11" required>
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
      <Field.Error class="error" />
    </Field.Root>
    <button class="button" type="submit">Submit</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
