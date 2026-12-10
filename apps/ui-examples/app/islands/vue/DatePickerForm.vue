<script setup lang="ts">
import { ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'
import { DatePicker } from '@hamur/ui-vue/date-picker'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'

const submitted = ref('')
function onFormSubmit(_values: unknown, details: { event: Event }) {
  const form = details.event.target as HTMLFormElement
  submitted.value = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
}
</script>

<template>
  <Form class="stack" @form-submit="onFormSubmit">
    <Field.Root name="due" class="field">
      <Field.Label>Due date</Field.Label>
      <DatePicker.Root locale="en-US" today="2026-11-07" required>
        <DatePicker.Control class="date-field date-picker-control">
          <DatePicker.Input class="date-field-input" />
          <DatePicker.Trigger class="date-picker-trigger">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 1.5v3M10.5 1.5v3" />
            </svg>
          </DatePicker.Trigger>
        </DatePicker.Control>
        <DatePicker.Portal>
          <DatePicker.Positioner :side-offset="8">
            <DatePicker.Popup class="popover date-picker-popup">
              <DatePicker.Calendar class="calendar">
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
              </DatePicker.Calendar>
            </DatePicker.Popup>
          </DatePicker.Positioner>
        </DatePicker.Portal>
      </DatePicker.Root>
      <Field.Error class="error" />
    </Field.Root>
    <button class="button" type="submit">Save</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
