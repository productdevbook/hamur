import { createSignal, For, Show } from 'solid-js'
import { AlertDialog } from '@hamur/ui-solid/alert-dialog'
import { Field } from '@hamur/ui-solid/field'
import { Form } from '@hamur/ui-solid/form'
import { SaveBar, type SaveBarRootActions } from '@hamur/ui-solid/save-bar'
import { play } from './_play'

const save = () => new Promise<void>((resolve) => setTimeout(resolve, 800))

export default function SaveBarLeaveExample() {
  const [view, setView] = createSignal('account')
  const [next, setNext] = createSignal<string | null>(null)
  const saveBar: { current: SaveBarRootActions | null } = { current: null }

  function go(event: MouseEvent, target: string) {
    event.preventDefault()
    if (saveBar.current?.isDirty()) {
      setNext(target)
    } else {
      setView(target)
    }
  }

  function leave() {
    const target = next()
    if (target) setView(target)
    setNext(null)
  }

  return (
    <div class="save-bar-demo">
      <div class="save-bar-frame" role="region" aria-label="Settings with two views" tabindex="0">
        <nav class="save-bar-views" aria-label="Settings">
          <For each={['account', 'plan']}>
            {(target) => (
              <a
                class="save-bar-view"
                href={`#save-bar-${target}`}
                aria-current={view() === target ? 'page' : undefined}
                onClick={(event) => go(event, target)}
              >
                {target === 'account' ? 'Account' : 'Plan'}
              </a>
            )}
          </For>
        </nav>
        <div class="save-bar-forms">
          <Show
            when={view() === 'account'}
            fallback={<p class="muted">You are on the free plan.</p>}
          >
            <Form id="save-bar-leave" class="stack" submitAction={save}>
              <Field.Root name="name" class="field">
                <Field.Label>Display name</Field.Label>
                <Field.Control class="input" required defaultValue="Ada" />
                <Field.Error class="error" />
              </Field.Root>
            </Form>
          </Show>
        </div>
        <SaveBar.Root
          {...play('Root', {
            forms: view() === 'account' ? ['save-bar-leave'] : [],
            actionsRef: saveBar,
          })}
        >
          <SaveBar.Status {...play('Status')} />
          <SaveBar.Bar class="save-bar" {...play('Bar')}>
            <p class="save-bar-message">Unsaved changes</p>
            <SaveBar.Discard class="button" {...play('Discard')}>
              Discard
            </SaveBar.Discard>
            <SaveBar.Save class="button save-bar-primary" {...play('Save')}>
              Save
            </SaveBar.Save>
          </SaveBar.Bar>
        </SaveBar.Root>
      </div>
      <AlertDialog.Root open={next() !== null} onOpenChange={(open) => !open && setNext(null)}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop class="save-bar-backdrop" />
          <AlertDialog.Popup class="save-bar-dialog">
            <AlertDialog.Title class="save-bar-dialog-title">Leave without saving?</AlertDialog.Title>
            <AlertDialog.Description class="muted">
              Your changes to this page are not saved.
            </AlertDialog.Description>
            <div class="save-bar-choices">
              <AlertDialog.Close class="button">Stay</AlertDialog.Close>
              <button
                type="button"
                class="button danger"
                onClick={() => {
                  saveBar.current?.discard()
                  leave()
                }}
              >
                Discard and leave
              </button>
              <button
                type="button"
                class="button"
                onClick={async () => {
                  if (await saveBar.current?.save()) leave()
                  else setNext(null)
                }}
              >
                Save and leave
              </button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  )
}
