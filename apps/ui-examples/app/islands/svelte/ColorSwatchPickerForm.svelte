<script lang="ts">
  import { ColorSwatchPicker } from '@hamur/ui-svelte/color-swatch-picker'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { play } from './_play'

  const tokens = [
    { name: 'Danger', value: '#e5484d' },
    { name: 'Warning', value: '#f76b15' },
    { name: 'Caution', value: '#ffc53d' },
    { name: 'Success', value: '#46a758' },
    { name: 'Info', value: '#0090ff' },
    { name: 'Brand', value: '#8e4ec6' },
  ]
  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="accent" class="field">
    <Field.Label>Accent token</Field.Label>
    <ColorSwatchPicker.Root class="color-swatch-picker" required {...play('Root')}>
      {#each tokens as t (t.value)}
        <ColorSwatchPicker.Item
          value={t.value}
          aria-label={t.name}
          class="color-swatch-picker-item"
          {...play('Item')}
        />
      {/each}
    </ColorSwatchPicker.Root>
    <Field.Description class="muted">Buttons and links use this token.</Field.Description>
    <Field.Error class="error" match="valueMissing">Choose an accent token before you save.</Field.Error>
  </Field.Root>
  <button class="button" type="submit">Save</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
