<script lang="ts">
  import { ColorPicker } from '@hamur/ui-svelte/color-picker'
  import { ColorSwatchPicker } from '@hamur/ui-svelte/color-swatch-picker'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'

  const presets = ['#e5484d', '#f76b15', '#ffc53d', '#46a758', '#0090ff', '#8e4ec6']
  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="brand" class="field">
    <Field.Label>Brand color</Field.Label>
    <ColorPicker.Root class="color-picker" required>
      <ColorPicker.Input class="input color-picker-input" placeholder="#rrggbb" />
      <ColorSwatchPicker.Root class="color-swatch-picker" aria-label="Presets">
        {#each presets as color (color)}
          <ColorSwatchPicker.Item value={color} class="color-swatch-picker-item" />
        {/each}
      </ColorSwatchPicker.Root>
    </ColorPicker.Root>
    <Field.Description class="muted">Type a color or pick a preset.</Field.Description>
    <Field.Error class="error" match="valueMissing">Choose a brand color before you send.</Field.Error>
  </Field.Root>
  <button class="button" type="submit">Send</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
