<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { TimePicker } from '@hamur/ui-vue/time-picker'
import type { TimeString } from '@hamur/ui-core'
import { play } from './_play'

const types = ['hour', 'minute', 'dayPeriod'] as const
const locale = ref('en-GB')
const value = ref<TimeString | null>(null)
</script>

<template>
  <div class="stack">
    <label class="field">
      Locale
      <select class="input" v-model="locale">
        <option value="en-GB">en-GB (24-hour)</option>
        <option value="en-US">en-US (12-hour)</option>
      </select>
    </label>
    <Field.Root name="reminder" class="field">
      <Field.Label>Reminder</Field.Label>
      <TimePicker.Root
        :locale="locale"
        :step="300"
        :value="value"
        @value-change="(next: TimeString | null) => (value = next)"
        v-bind="play('Root')"
      >
        <TimePicker.Control class="date-field date-picker-control" v-bind="play('Control')">
          <TimePicker.Input class="date-field-input" v-bind="play('Input')" />
          <TimePicker.Trigger class="date-picker-trigger" v-bind="play('Trigger')">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
            </svg>
          </TimePicker.Trigger>
        </TimePicker.Control>
        <TimePicker.Portal v-bind="play('Portal')">
          <TimePicker.Positioner :side-offset="8" v-bind="play('Positioner')">
            <TimePicker.Popup class="popover time-picker-popup" v-bind="play('Popup')">
              <TimePicker.Columns class="time-picker-columns" v-bind="play('Columns')">
                <div v-for="type in types" :key="type" class="time-picker-column-group">
                  <TimePicker.ColumnLabel
                    :type="type"
                    class="time-picker-column-label"
                    v-bind="play('ColumnLabel')"
                  />
                  <TimePicker.Column :type="type" class="time-picker-column" v-bind="play('Column')" />
                </div>
              </TimePicker.Columns>
              <TimePicker.Close class="date-picker-preset date-picker-close" v-bind="play('Close')"
                >Done</TimePicker.Close
              >
            </TimePicker.Popup>
          </TimePicker.Positioner>
        </TimePicker.Portal>
      </TimePicker.Root>
    </Field.Root>
    <p class="muted">Value: {{ value ?? 'none' }}</p>
  </div>
</template>
