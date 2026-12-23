import * as React from 'react'
import { AlertDialog } from '@hamur/ui-react/alert-dialog'
import { Field } from '@hamur/ui-react/field'
import { Form } from '@hamur/ui-react/form'
import { SaveBar } from '@hamur/ui-react/save-bar'
import { play } from './_play'

const save = () => new Promise<void>((resolve) => setTimeout(resolve, 800))

export default function SaveBarLeaveExample() {
  const [view, setView] = React.useState('account')
  const [next, setNext] = React.useState<string | null>(null)
  const saveBar = React.useRef<SaveBar.Root.Actions | null>(null)

  function go(event: React.MouseEvent, target: string) {
    event.preventDefault()
    if (saveBar.current?.isDirty()) {
      setNext(target)
    } else {
      setView(target)
    }
  }

  function leave() {
    if (next) setView(next)
    setNext(null)
  }

  return (
    <div className="save-bar-demo">
      <div className="save-bar-frame" role="region" aria-label="Settings with two views" tabIndex={0}>
        <nav className="save-bar-views" aria-label="Settings">
          {['account', 'plan'].map((target) => (
            <a
              key={target}
              className="save-bar-view"
              href={`#save-bar-${target}`}
              aria-current={view === target ? 'page' : undefined}
              onClick={(event) => go(event, target)}
            >
              {target === 'account' ? 'Account' : 'Plan'}
            </a>
          ))}
        </nav>
        <div className="save-bar-forms">
          {view === 'account' ? (
            <Form id="save-bar-leave" className="stack" submitAction={save}>
              <Field.Root name="name" className="field">
                <Field.Label>Display name</Field.Label>
                <Field.Control className="input" required defaultValue="Ada" />
                <Field.Error className="error" />
              </Field.Root>
            </Form>
          ) : (
            <p className="muted">You are on the free plan.</p>
          )}
        </div>
        <SaveBar.Root
          {...play('Root', {
            forms: view === 'account' ? ['save-bar-leave'] : [],
            actionsRef: saveBar,
          })}
        >
          <SaveBar.Status {...play('Status')} />
          <SaveBar.Bar className="save-bar" {...play('Bar')}>
            <p className="save-bar-message">Unsaved changes</p>
            <SaveBar.Discard className="button" {...play('Discard')}>
              Discard
            </SaveBar.Discard>
            <SaveBar.Save className="button save-bar-primary" {...play('Save')}>
              Save
            </SaveBar.Save>
          </SaveBar.Bar>
        </SaveBar.Root>
      </div>
      <AlertDialog.Root open={next !== null} onOpenChange={(open) => !open && setNext(null)}>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="save-bar-backdrop" />
          <AlertDialog.Popup className="save-bar-dialog">
            <AlertDialog.Title className="save-bar-dialog-title">Leave without saving?</AlertDialog.Title>
            <AlertDialog.Description className="muted">
              Your changes to this page are not saved.
            </AlertDialog.Description>
            <div className="save-bar-choices">
              <AlertDialog.Close className="button">Stay</AlertDialog.Close>
              <button
                type="button"
                className="button danger"
                onClick={() => {
                  saveBar.current?.discard()
                  leave()
                }}
              >
                Discard and leave
              </button>
              <button
                type="button"
                className="button"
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
