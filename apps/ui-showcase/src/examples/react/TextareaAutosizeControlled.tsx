import * as React from 'react'
import { Field } from '@hamur/ui-react/field'
import { TextareaAutosize } from '@hamur/ui-react/textarea-autosize'
import { play } from '../play'

const BIO =
  'Product designer in Lisbon.\nI draw interfaces.\nOff screen: tiles and trams.\nAsk me about type.'

export default function TextareaAutosizeControlledExample() {
  const [value, setValue] = React.useState('')
  return (
    <div className="stack">
      <Field.Root name="bio" className="field">
        <Field.Label>Bio</Field.Label>
        <TextareaAutosize
          className="textarea-autosize"
          value={value}
          minRows={2}
          maxRows={8}
          maxLength={280}
          {...play('TextareaAutosize', { onValueChange: (next: string) => setValue(next) })}
        />
        <Field.Description className="muted">{value.length} of 280 characters</Field.Description>
      </Field.Root>
      <div className="row">
        <button className="button" type="button" onClick={() => setValue(BIO)}>
          Fill
        </button>
        <button className="button" type="button" onClick={() => setValue('')}>
          Clear
        </button>
      </div>
    </div>
  )
}
