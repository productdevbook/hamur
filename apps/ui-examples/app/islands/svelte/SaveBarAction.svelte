<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { SaveBar } from '@hamur/ui-svelte/save-bar'
  import { play } from './_play'

  let saved = $state('')
  const forms = ['save-bar-shop', 'save-bar-address']

  async function saveAction(values: Record<string, unknown>) {
    await new Promise((resolve) => setTimeout(resolve, 800))
    if (values.slug === 'admin') {
      return { errors: { slug: 'This address is taken.' } }
    }
    saved = JSON.stringify(values)
    return undefined
  }
</script>

<div class="save-bar-demo">
  <div class="save-bar-frame" role="region" aria-label="Shop settings" tabindex="0">
    <div class="save-bar-forms">
      <Form id="save-bar-shop" class="stack">
        <h3 class="save-bar-heading">Shop</h3>
        <Field.Root name="shop" class="field">
          <Field.Label>Shop name</Field.Label>
          <Field.Control class="input" required defaultValue="Corner Bakery" />
          <Field.Error class="error" />
        </Field.Root>
      </Form>
      <Form id="save-bar-address" class="stack">
        <h3 class="save-bar-heading">Web address</h3>
        <Field.Root name="slug" class="field">
          <Field.Label>Address</Field.Label>
          <Field.Control class="input" required defaultValue="corner-bakery" />
          <Field.Description class="muted">Try “admin” to see an error.</Field.Description>
          <Field.Error class="error" />
        </Field.Root>
      </Form>
    </div>
    <SaveBar.Root {...play('Root', { forms, saveAction })}>
      <SaveBar.Status {...play('Status')} />
      <SaveBar.Bar class="save-bar" {...play('Bar')}>
        <p class="save-bar-message">Unsaved changes</p>
        <SaveBar.Discard class="button" {...play('Discard')}>Discard</SaveBar.Discard>
        <SaveBar.Save class="button save-bar-primary" {...play('Save')}>Save</SaveBar.Save>
      </SaveBar.Bar>
    </SaveBar.Root>
  </div>
  <output class="output save-bar-log">{saved}</output>
</div>
