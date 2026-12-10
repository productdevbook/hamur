<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { Listbox } from '@hamur/ui-svelte/listbox'
  import { play } from './_play'

  const sizes = [
    { value: 'small', label: 'Small' },
    { value: 'medium', label: 'Medium' },
    { value: 'large', label: 'Large' },
  ]
  const toppings = [
    { value: 'cheese', label: 'Cheese' },
    { value: 'olives', label: 'Olives' },
    { value: 'peppers', label: 'Peppers' },
  ]
  let submitted = $state('')
  function onFormSubmit(_values: unknown, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    // A multiple listbox submits one entry per value: toppings=cheese&toppings=olives.
    submitted = [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
</script>

<Form class="stack" {onFormSubmit}>
  <Field.Root name="size" class="field">
    <Field.Label class="listbox-label">Size</Field.Label>
    <Listbox.Root class="listbox" required {...play('Root')}>
      {#each sizes as size (size.value)}
        <Listbox.Item value={size.value} class="listbox-item" {...play('Item')}>
          <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
          <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{size.label}</Listbox.ItemText>
        </Listbox.Item>
      {/each}
    </Listbox.Root>
    <Field.Error class="error" />
  </Field.Root>
  <Field.Root name="toppings" class="field">
    <Field.Label class="listbox-label">Toppings</Field.Label>
    <Listbox.Root class="listbox" multiple defaultValue={['cheese', 'olives']} {...play('Root')}>
      {#each toppings as topping (topping.value)}
        <Listbox.Item value={topping.value} class="listbox-item" {...play('Item')}>
          <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>✓</Listbox.ItemIndicator>
          <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>{topping.label}</Listbox.ItemText>
        </Listbox.Item>
      {/each}
    </Listbox.Root>
  </Field.Root>
  <button class="button" type="submit">Order</button>
  {#if submitted}
    <pre class="output">{submitted}</pre>
  {/if}
</Form>
