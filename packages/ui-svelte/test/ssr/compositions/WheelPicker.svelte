<script lang="ts">
  import { WheelPicker } from '../../../src/wheel-picker'
</script>

<WheelPicker.Root aria-label="Time">
  <WheelPicker.Indicator />
  <WheelPicker.ColumnLabel>Hour</WheelPicker.ColumnLabel>
  <WheelPicker.Column name="hour" items={['07', '08', '09']} defaultValue="08">
    {#snippet children(item)}
      <WheelPicker.Item value={item}>{item}</WheelPicker.Item>
    {/snippet}
  </WheelPicker.Column>
</WheelPicker.Root>
