<script lang="ts">
  import { Field, FieldLabel } from '#lib/components/ui/field/index.js'
  import {
    WeekPicker,
    WeekPickerCalendar,
    WeekPickerPopup,
    WeekPickerPortal,
    WeekPickerPositioner,
    WeekPickerTrigger,
  } from '#lib/components/ui/week-picker/index.js'
</script>

<Field class="w-64">
  <FieldLabel>Reporting week</FieldLabel>
  <WeekPicker locale="en-US" today="2026-11-11" defaultValue="2026-11-11">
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
