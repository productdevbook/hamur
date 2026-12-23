<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { Fieldset } from '@hamur/ui-svelte/fieldset'
  import { Repeater } from '@hamur/ui-svelte/repeater'
  import type { RepeaterRow } from '@hamur/ui-core'

  const contacts = [{ id: 'ada' }, { id: 'grace' }]
  let added = 0
  const createContact = () => ({ id: `contact-${(added += 1)}` })
</script>

{#snippet line(contact: { id: string }, row: RepeaterRow)}
  <Repeater.Item class="repeater-item" value={contact}>
    <Repeater.Handle class="repeater-handle">
      <svg class="repeater-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
      </svg>
    </Repeater.Handle>
    <Fieldset.Root class="repeater-fields">
      <Fieldset.Legend class="repeater-legend">Contact {row.index + 1}</Fieldset.Legend>
      <Field.Root name={row.name('name')} class="field">
        <Field.Label>Name</Field.Label>
        <Field.Control class="input" />
      </Field.Root>
      <Field.Root name={row.name('email')} class="field">
        <Field.Label>Email</Field.Label>
        <Field.Control class="input" type="email" />
      </Field.Root>
    </Fieldset.Root>
    <Repeater.Remove class="button repeater-remove">Remove</Repeater.Remove>
  </Repeater.Item>
{/snippet}

<Repeater.Root class="repeater" name="contacts" defaultValue={contacts} createItem={createContact}>
  <Repeater.List class="repeater-list" aria-label="Contacts" children={line} />
  <div class="row">
    <Repeater.Add class="button">Add contact</Repeater.Add>
    <Repeater.Undo class="button">Undo remove</Repeater.Undo>
  </div>
</Repeater.Root>
