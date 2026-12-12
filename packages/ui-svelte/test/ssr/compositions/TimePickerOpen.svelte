<script lang="ts">
  import { TimePicker } from '../../../src/time-picker'
</script>

<!-- Open from the start: `now` gives the list its focused time on the server. -->
<TimePicker.Root defaultOpen locale="en-US" now="09:00" defaultValue="10:00">
  <TimePicker.Control aria-label="Start time">
    <TimePicker.Input />
    <TimePicker.Trigger>Open</TimePicker.Trigger>
  </TimePicker.Control>
  <TimePicker.Portal>
    <TimePicker.Positioner>
      <TimePicker.Popup>
        <TimePicker.Preset value="12:00">Noon</TimePicker.Preset>
        <TimePicker.List step={3600} />
        <TimePicker.Close>Close</TimePicker.Close>
      </TimePicker.Popup>
    </TimePicker.Positioner>
  </TimePicker.Portal>
</TimePicker.Root>
