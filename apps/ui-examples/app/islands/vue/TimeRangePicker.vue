<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { TimeRangePicker } from '@hamur/ui-vue/time-range-picker'
import type { TimeRange } from '@hamur/ui-core'
import { play } from './_play'

const shift = ref<TimeRange | null>({ start: '22:00', end: '06:00' })
</script>

<template>
  <div class="stack">
    <Field.Root name="shift" class="field">
      <Field.Label>Night shift</Field.Label>
      <TimeRangePicker.Root
        locale="en-US"
        overnight
        :value="shift"
        @value-change="(next: TimeRange | null) => (shift = next)"
        v-bind="play('Root')"
      >
        <TimeRangePicker.Control class="date-field date-picker-control" v-bind="play('Control')">
          <TimeRangePicker.Input
            type="start"
            class="date-field-input date-range-picker-input"
            v-bind="play('Input')"
          />
          <TimeRangePicker.Separator class="date-range-picker-separator" v-bind="play('Separator')"
            >–</TimeRangePicker.Separator
          >
          <TimeRangePicker.Input
            type="end"
            class="date-field-input date-range-picker-input"
            v-bind="play('Input')"
          />
          <TimeRangePicker.Clear class="date-field-clear" v-bind="play('Clear')"
            >×</TimeRangePicker.Clear
          >
          <TimeRangePicker.Trigger class="date-picker-trigger" v-bind="play('Trigger')">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
            </svg>
          </TimeRangePicker.Trigger>
        </TimeRangePicker.Control>
        <TimeRangePicker.Portal v-bind="play('Portal')">
          <TimeRangePicker.Positioner :side-offset="8" v-bind="play('Positioner')">
            <TimeRangePicker.Popup class="popover time-picker-popup" v-bind="play('Popup')">
              <TimeRangePicker.List
                class="time-picker-list"
                :step="3600"
                v-bind="play('List')"
                v-slot="{ options }"
              >
                <TimeRangePicker.Option
                  v-for="option in options"
                  :key="option.key"
                  :option="option"
                  class="time-picker-option"
                  v-bind="play('Option')"
                />
              </TimeRangePicker.List>
            </TimeRangePicker.Popup>
          </TimeRangePicker.Positioner>
        </TimeRangePicker.Portal>
      </TimeRangePicker.Root>
    </Field.Root>
    <p class="muted">Shift: {{ shift ? `${shift.start} to ${shift.end}` : 'none' }}</p>
  </div>
</template>
