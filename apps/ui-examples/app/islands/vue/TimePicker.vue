<script setup lang="ts">
import { ref } from 'vue'
import { Field } from '@hamur/ui-vue/field'
import { Listbox } from '@hamur/ui-vue/listbox'
import { Popover } from '@hamur/ui-vue/popover'
import { TimeField } from '@hamur/ui-vue/time-field'

const pad = (number: number) => String(number).padStart(2, '0')
const times = Array.from({ length: 96 }, (_, index) => {
  const hour = Math.floor(index / 4)
  const minute = (index % 4) * 15
  return {
    value: `${pad(hour)}:${pad(minute)}`,
    label: `${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? 'AM' : 'PM'}`,
  }
})

const value = ref<string | null>('09:30')
const open = ref(false)

function pick(next: string) {
  value.value = next
  open.value = false
}
</script>

<template>
  <Field.Root class="field">
    <Field.Label>Start time</Field.Label>
    <Popover.Root :open="open" @open-change="(next: boolean) => (open = next)">
      <TimeField.Root
        class="date-field date-picker-control"
        locale="en-US"
        today="2026-11-07"
        :hour-cycle="12"
        :value="value"
        @value-change="(next: string | null) => (value = next)"
      >
        <TimeField.Input class="date-field-input" />
        <Popover.Trigger class="date-picker-trigger" aria-label="Choose a time">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8 4.5V8l2.5 1.5" />
          </svg>
        </Popover.Trigger>
      </TimeField.Root>
      <Popover.Portal>
        <Popover.Positioner :side-offset="8">
          <Popover.Popup class="popover time-picker-popup" aria-label="Choose a time">
            <Listbox.Root
              class="listbox time-picker-list"
              aria-label="Times"
              :value="value"
              @value-change="pick"
              @keydown.enter="open = false"
            >
              <Listbox.Item
                v-for="time in times"
                :key="time.value"
                :value="time.value"
                class="listbox-item"
                @click="open = false"
              >
                <Listbox.ItemIndicator class="listbox-item-indicator">✓</Listbox.ItemIndicator>
                <Listbox.ItemText class="listbox-item-text">{{ time.label }}</Listbox.ItemText>
              </Listbox.Item>
            </Listbox.Root>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
    <p class="muted">Value: {{ value ?? 'none' }}</p>
  </Field.Root>
</template>
