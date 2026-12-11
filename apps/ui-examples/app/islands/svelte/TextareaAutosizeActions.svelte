<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { TextareaAutosize } from '@hamur/ui-svelte/textarea-autosize'
  import type { TextareaAutosizeActions } from '@hamur/ui-svelte/textarea-autosize'
  import { play } from './_play'

  const TEMPLATE = 'Steps to reproduce:\n1.\n2.\nExpected:\nActual:'
  let textarea = $state<HTMLTextAreaElement | null>(null)
  const actions: { current: TextareaAutosizeActions | null } = { current: null }
  function insert() {
    if (!textarea) return
    textarea.value = TEMPLATE
    actions.current?.updateHeight()
  }
</script>

<div class="stack">
  <Field.Root name="report" class="field">
    <Field.Label>Bug report</Field.Label>
    <TextareaAutosize
      bind:ref={textarea}
      actionsRef={actions}
      class="textarea-autosize"
      minRows={2}
      {...play('TextareaAutosize')}
    />
    <Field.Description class="muted">
      The template is written from script, so updateHeight() sizes the field for it.
    </Field.Description>
  </Field.Root>
  <div class="row">
    <button class="button" type="button" onclick={insert}>Insert template</button>
  </div>
</div>
