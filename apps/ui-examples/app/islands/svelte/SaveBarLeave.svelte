<script lang="ts">
  import { AlertDialog } from '@hamur/ui-svelte/alert-dialog'
  import { Field } from '@hamur/ui-svelte/field'
  import { Form } from '@hamur/ui-svelte/form'
  import { SaveBar, type SaveBarRootActions } from '@hamur/ui-svelte/save-bar'
  import { play } from './_play'

  const save = () => new Promise<void>((resolve) => setTimeout(resolve, 800))
  let view = $state('account')
  let next = $state<string | null>(null)
  const saveBar: { current: SaveBarRootActions | null } = { current: null }
  const forms = $derived(view === 'account' ? ['save-bar-leave'] : [])

  function go(event: MouseEvent, target: string) {
    event.preventDefault()
    if (saveBar.current?.isDirty()) {
      next = target
    } else {
      view = target
    }
  }

  function leave() {
    if (next) view = next
    next = null
  }

  function discardAndLeave() {
    saveBar.current?.discard()
    leave()
  }

  async function saveAndLeave() {
    if (await saveBar.current?.save()) leave()
    else next = null
  }
</script>

<div class="save-bar-demo">
  <div class="save-bar-frame" role="region" aria-label="Settings with two views" tabindex="0">
    <nav class="save-bar-views" aria-label="Settings">
      {#each ['account', 'plan'] as target (target)}
        <a
          class="save-bar-view"
          href={`#save-bar-${target}`}
          aria-current={view === target ? 'page' : undefined}
          onclick={(event) => go(event, target)}
          >{target === 'account' ? 'Account' : 'Plan'}</a
        >
      {/each}
    </nav>
    <div class="save-bar-forms">
      {#if view === 'account'}
        <Form id="save-bar-leave" class="stack" submitAction={save}>
          <Field.Root name="name" class="field">
            <Field.Label>Display name</Field.Label>
            <Field.Control class="input" required defaultValue="Ada" />
            <Field.Error class="error" />
          </Field.Root>
        </Form>
      {:else}
        <p class="muted">You are on the free plan.</p>
      {/if}
    </div>
    <SaveBar.Root {...play('Root', { forms, actionsRef: saveBar })}>
      <SaveBar.Status {...play('Status')} />
      <SaveBar.Bar class="save-bar" {...play('Bar')}>
        <p class="save-bar-message">Unsaved changes</p>
        <SaveBar.Discard class="button" {...play('Discard')}>Discard</SaveBar.Discard>
        <SaveBar.Save class="button save-bar-primary" {...play('Save')}>Save</SaveBar.Save>
      </SaveBar.Bar>
    </SaveBar.Root>
  </div>
  <AlertDialog.Root open={next !== null} onOpenChange={(open: boolean) => !open && (next = null)}>
    <AlertDialog.Portal>
      <AlertDialog.Backdrop class="save-bar-backdrop" />
      <AlertDialog.Popup class="save-bar-dialog">
        <AlertDialog.Title class="save-bar-dialog-title">Leave without saving?</AlertDialog.Title>
        <AlertDialog.Description class="muted">
          Your changes to this page are not saved.
        </AlertDialog.Description>
        <div class="save-bar-choices">
          <AlertDialog.Close class="button">Stay</AlertDialog.Close>
          <button type="button" class="button danger" onclick={discardAndLeave}>
            Discard and leave
          </button>
          <button type="button" class="button" onclick={saveAndLeave}>Save and leave</button>
        </div>
      </AlertDialog.Popup>
    </AlertDialog.Portal>
  </AlertDialog.Root>
</div>
