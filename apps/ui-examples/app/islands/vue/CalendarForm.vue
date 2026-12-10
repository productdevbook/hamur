<script setup lang="ts">
import { ref } from 'vue'
import { Calendar } from '@hamur/ui-vue/calendar'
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
    <Field.Root name="arrival" class="field">
      <Field.Label class="calendar-label">Arrival</Field.Label>
      <Calendar.Root class="calendar" locale="en-US" today="2026-11-07" required>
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
      <Field.Error class="error" />
    </Field.Root>
    <button class="button" type="submit">Book</button>
    <pre v-if="submitted" class="output">{{ submitted }}</pre>
  </Form>
</template>
