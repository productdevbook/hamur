<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'
import { WeekCalendar } from '@hamur/ui-vue/week-calendar'
import { WeekPicker } from '@hamur/ui-vue/week-picker'

const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="leave" class="field">
      <Field.Label>Week of leave</Field.Label>
      <WeekPicker.Root locale="en-US" today="2026-11-11" min="2026-11-08" max="2026-12-20" required>
        <WeekPicker.Trigger class="week-picker-trigger">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
          </svg>
          <WeekPicker.Value class="week-picker-value" />
        </WeekPicker.Trigger>
        <WeekPicker.Portal>
          <WeekPicker.Positioner :side-offset="8">
            <WeekPicker.Popup class="popover date-picker-popup">
              <WeekPicker.Calendar class="calendar">
                <div class="calendar-header">
                  <WeekCalendar.PrevButton class="calendar-nav">‹</WeekCalendar.PrevButton>
                  <WeekCalendar.Heading class="calendar-heading" />
                  <WeekCalendar.NextButton class="calendar-nav">›</WeekCalendar.NextButton>
                </div>
                <WeekCalendar.Grid
                  class="calendar-grid week-calendar-grid"
                  v-slot="{ weekdays, weeks }"
                >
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
              </WeekPicker.Calendar>
            </WeekPicker.Popup>
          </WeekPicker.Positioner>
        </WeekPicker.Portal>
      </WeekPicker.Root>
      <Field.Description class="muted">From November 8 to December 20.</Field.Description>
      <Field.Error class="error" />
    </Field.Root>
    <button class="button" type="submit">Submit</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
