<script lang="ts">
  import { Label } from '#lib/components/ui/label/index.js'
  import {
    NumberField,
    NumberFieldDecrement,
    NumberFieldGroup,
    NumberFieldIncrement,
    NumberFieldInput,
    NumberFieldScrubArea,
  } from '#lib/components/ui/number-field/index.js'
</script>

<!-- shadcn has no Number Field; the content follows the headless Number Field's demo. -->
<NumberField id="number-field-demo" defaultValue={1} min={0}>
  <NumberFieldScrubArea>
    <Label for="number-field-demo">Quantity</Label>
  </NumberFieldScrubArea>
  <NumberFieldGroup>
    <NumberFieldDecrement />
    <NumberFieldInput />
    <NumberFieldIncrement />
  </NumberFieldGroup>
</NumberField>
