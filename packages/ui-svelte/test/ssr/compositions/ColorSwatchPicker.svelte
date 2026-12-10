<script lang="ts">
  import { ColorSwatchPicker } from '../../../src/color-swatch-picker'
  import { Field } from '../../../src/field'
</script>

<!-- The tab stop is set once the items have registered after mount. -->
<Field.Root name="accent">
  <Field.Label>Accent</Field.Label>
  <ColorSwatchPicker.Root defaultValue="#00ff00">
    <ColorSwatchPicker.Item value="#ff0000" />
    <ColorSwatchPicker.Item value="#00ff00" />
    <ColorSwatchPicker.Item value="#0000ff" disabled />
  </ColorSwatchPicker.Root>
  <Field.Description>One of three</Field.Description>
</Field.Root>
<p>after</p>
