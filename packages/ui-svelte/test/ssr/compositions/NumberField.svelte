<script lang="ts">
  import { NumberField } from '../../../src/number-field'
</script>

<NumberField.Root defaultValue={100} name="amount">
  <NumberField.ScrubArea>
    <span>Amount</span>
    <NumberField.ScrubAreaCursor />
  </NumberField.ScrubArea>
  <NumberField.Group>
    <NumberField.Decrement>-</NumberField.Decrement>
    <NumberField.Input />
    <NumberField.Increment>+</NumberField.Increment>
  </NumberField.Group>
</NumberField.Root>
