<script setup lang="ts">
import { Field, FieldLabel } from '@/components/ui/field'
import {
  WeekPicker,
  WeekPickerCalendar,
  WeekPickerPopup,
  WeekPickerPortal,
  WeekPickerPositioner,
  WeekPickerTrigger,
} from '@/components/ui/week-picker'
</script>

<template>
  <Field class="w-64">
    <FieldLabel>Reporting week</FieldLabel>
    <WeekPicker locale="en-US" today="2026-11-11" default-value="2026-11-11">
      <WeekPickerTrigger />
      <WeekPickerPortal>
        <WeekPickerPositioner>
          <WeekPickerPopup>
            <WeekPickerCalendar />
          </WeekPickerPopup>
        </WeekPickerPositioner>
      </WeekPickerPortal>
    </WeekPicker>
  </Field>
</template>
