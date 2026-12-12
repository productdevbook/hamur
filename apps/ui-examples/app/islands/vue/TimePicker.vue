<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { TimePicker } from '@hamur/ui-vue/time-picker'
import type { TimeString } from '@hamur/ui-core'
import { play } from './_play'

const value = ref<TimeString | null>('09:30')
</script>

<template>
  <div class="stack">
    <Field.Root name="start" class="field">
      <Field.Label>Start time</Field.Label>
      <TimePicker.Root
        locale="en-US"
        min="07:00"
        max="20:00"
        :value="value"
        @value-change="(next: TimeString | null) => (value = next)"
        v-bind="play('Root')"
      >
        <TimePicker.Control class="date-field date-picker-control" v-bind="play('Control')">
          <TimePicker.Input class="date-field-input" v-bind="play('Input')" />
          <TimePicker.Clear class="date-field-clear" v-bind="play('Clear')">×</TimePicker.Clear>
          <TimePicker.Trigger class="date-picker-trigger" v-bind="play('Trigger')">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
            </svg>
          </TimePicker.Trigger>
        </TimePicker.Control>
        <TimePicker.Portal v-bind="play('Portal')">
          <TimePicker.Positioner :side-offset="8" v-bind="play('Positioner')">
            <TimePicker.Popup class="popover time-picker-popup" v-bind="play('Popup')">
              <TimePicker.List
                class="time-picker-list"
                :step="900"
                v-bind="play('List')"
                v-slot="{ options }"
              >
                <TimePicker.Option
                  v-for="option in options"
                  :key="option.key"
                  :option="option"
                  class="time-picker-option"
                  v-bind="play('Option')"
                />
              </TimePicker.List>
            </TimePicker.Popup>
          </TimePicker.Positioner>
        </TimePicker.Portal>
      </TimePicker.Root>
    </Field.Root>
    <p class="muted">Value: {{ value ?? 'none' }}</p>
  </div>
</template>
