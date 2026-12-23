<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Fieldset } from '@hamur/ui-svelte/fieldset'
  import { Form } from '@hamur/ui-svelte/form'
  import { Repeater } from '@hamur/ui-svelte/repeater'
  import type { RepeaterRow } from '@hamur/ui-core'

  const phones = [{ id: 'first' }]
  let added = 0
  const createPhone = () => ({ id: `phone-${(added += 1)}` })
  let errors = $state.raw<Record<string, string>>({})
  let submitted = $state('')

  function onFormSubmit(values: Record<string, unknown>, details: { event: Event }) {
    const form = details.event.target as HTMLFormElement
    const short = Object.entries(values)
      .filter(([name, value]) => name.endsWith('.number') && String(value).length < 7)
      .map(([name]) => [name, 'Enter at least 7 digits.'])
    errors = Object.fromEntries(short)
    submitted = short.length
      ? ''
      : [...new FormData(form)].map(([key, value]) => `${key}=${value}`).join('&')
  }
  function reset() {
    errors = {}
    submitted = ''
  }
</script>

{#snippet phone(item: { id: string }, row: RepeaterRow)}
  <Repeater.Item class="repeater-item" value={item}>
    <Fieldset.Root class="repeater-fields">
      <Fieldset.Legend class="repeater-legend">Phone {row.index + 1}</Fieldset.Legend>
      <Field.Root name={row.name('number')} class="field">
        <Field.Label>Number</Field.Label>
        <Field.Control class="input" type="tel" required />
        <Field.Error class="error" />
      </Field.Root>
      <Field.Root name={row.name('kind')} class="field">
        <Field.Label>Kind</Field.Label>
        <Field.Control class="input" defaultValue="mobile" />
      </Field.Root>
    </Fieldset.Root>
    <Repeater.Remove class="button repeater-remove">Remove</Repeater.Remove>
  </Repeater.Item>
{/snippet}

<Form class="stack repeater" {errors} {onFormSubmit}>
  <Repeater.Root
    class="repeater"
    name="phones"
    defaultValue={phones}
    createItem={createPhone}
    min={1}
  >
    <Repeater.List class="repeater-list" aria-label="Phone numbers" children={phone} />
    <div class="row">
      <Repeater.Add class="button">Add phone</Repeater.Add>
      <Repeater.Undo class="button">Undo remove</Repeater.Undo>
    </div>
  </Repeater.Root>
  <div class="row">
    <button class="button" type="submit">Save</button>
    <button class="button" type="reset" onclick={reset}>Reset</button>
  </div>
  {#if submitted}
    <pre class="repeater-output">{submitted}</pre>
  {/if}
</Form>
