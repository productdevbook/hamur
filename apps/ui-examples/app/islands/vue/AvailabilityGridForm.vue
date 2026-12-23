<script setup lang="ts">
import { ref } from 'vue'
import { AvailabilityGrid } from '@hamur/ui-vue/availability-grid'
import { Field } from '@hamur/ui-vue/field'
import { Form } from '@hamur/ui-vue/form'

const sent = ref('')
function onFormSubmit(values: Record<string, unknown>) {
  sent.value = JSON.stringify(values.interview)
}
</script>

<template>
  <Form class="availability-stack" @form-submit="onFormSubmit" @reset="sent = ''">
    <Field.Root name="interview" class="field">
      <Field.Label>Times you can interview</Field.Label>
      <AvailabilityGrid.Root
        class="availability"
        :days="[1, 2, 3, 4, 5]"
        min-time="09:00"
        max-time="17:00"
        :slot-duration="60"
        required
      >
        <AvailabilityGrid.Grid v-slot="layout" class="availability-table">
          <AvailabilityGrid.GridHeader>
            <AvailabilityGrid.GridRow>
              <td />
              <AvailabilityGrid.DayHeader
                v-for="day in layout.days"
                :key="day.day"
                :day="day.day"
              />
            </AvailabilityGrid.GridRow>
          </AvailabilityGrid.GridHeader>
          <AvailabilityGrid.GridBody>
            <AvailabilityGrid.GridRow v-for="row in layout.rows" :key="row.time">
              <AvailabilityGrid.TimeHeader :time="row.time" />
              <AvailabilityGrid.Cell
                v-for="day in layout.days"
                :key="day.day"
                :day="day.day"
                :time="row.time"
              />
            </AvailabilityGrid.GridRow>
          </AvailabilityGrid.GridBody>
        </AvailabilityGrid.Grid>
      </AvailabilityGrid.Root>
      <Field.Error class="error" match="valueMissing">Paint at least one time.</Field.Error>
    </Field.Root>
    <div class="row">
      <button type="reset" class="button">Reset</button>
      <button type="submit" class="button">Send</button>
    </div>
    <pre v-if="sent" class="output">{{ sent }}</pre>
  </Form>
</template>
