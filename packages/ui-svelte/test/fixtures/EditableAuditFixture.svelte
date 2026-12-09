<script lang="ts">
  import { Editable } from '../../src/editable'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  let {
    variant = 'plain',
    root = {},
    preview = {},
    input = {},
    field = {},
    multiline = false,
    snippets = false,
    triggers = true,
    onFormSubmit,
  }: Record<string, any> = $props()
</script>

{#snippet textarea(props: Record<string, any>)}
  <textarea {...props}></textarea>
{/snippet}

{#snippet shown()}<b data-testid="shown">custom</b>{/snippet}

{#snippet parts()}
  {#if snippets}
    <Editable.Preview data-testid="preview" {...preview}>{@render shown()}</Editable.Preview>
  {:else}
    <Editable.Preview data-testid="preview" {...preview} />
  {/if}
  {#if multiline}
    <Editable.Input data-testid="input" aria-label="Name" render={textarea} {...input} />
  {:else}
    <Editable.Input data-testid="input" aria-label="Name" {...input} />
  {/if}
  {#if triggers}
    <Editable.EditTrigger data-testid="edit">Edit</Editable.EditTrigger>
    <Editable.SubmitTrigger data-testid="submit">Save</Editable.SubmitTrigger>
    <Editable.CancelTrigger data-testid="cancel">Cancel</Editable.CancelTrigger>
  {/if}
{/snippet}

{#if variant === 'plain'}
  <Editable.Root data-testid="root" {...root}>{@render parts()}</Editable.Root>
{:else if variant === 'field'}
  <Field.Root name="displayName" {...field}>
    <Field.Label data-testid="label">Display name</Field.Label>
    <Editable.Root data-testid="root" {...root}>{@render parts()}</Editable.Root>
    <Field.Description data-testid="description">Shown on your profile</Field.Description>
  </Field.Root>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="displayName">
      <Editable.Root data-testid="root" {...root}>{@render parts()}</Editable.Root>
    </Field.Root>
    <button type="submit" data-testid="send">Send</button>
  </Form>
{:else if variant === 'outside'}
  <Editable.EditTrigger data-testid="edit">Edit</Editable.EditTrigger>
{/if}
