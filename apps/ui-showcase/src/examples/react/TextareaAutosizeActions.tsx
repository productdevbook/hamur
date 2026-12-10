import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { TextareaAutosize } from '@hamur/ui-react/textarea-autosize'
import { play } from '../play'

const TEMPLATE = 'Steps to reproduce:\n1.\n2.\nExpected:\nActual:'

export default function TextareaAutosizeActionsExample() {
  const textarea = React.useRef<HTMLTextAreaElement>(null)
  const actions = React.useRef<TextareaAutosize.Actions>(null)
  function insert() {
    if (!textarea.current) return
    textarea.current.value = TEMPLATE
    actions.current?.updateHeight()
  }
  return (
    <div className="stack">
      <Field.Root name="report" className="field">
        <Field.Label>Bug report</Field.Label>
        <TextareaAutosize
          ref={textarea}
          actionsRef={actions}
          className="textarea-autosize"
          minRows={2}
          {...play('TextareaAutosize')}
        />
        <Field.Description className="muted">
          The template is written from script, so updateHeight() sizes the field for it.
        </Field.Description>
      </Field.Root>
      <div className="row">
        <button className="button" type="button" onClick={insert}>
          Insert template
        </button>
      </div>
    </div>
  )
}
