import { createSignal } from 'solid-js'
import { Field } from '@hamur/ui-solid/field'
import { TextareaAutosize } from '@hamur/ui-solid/textarea-autosize'
import { play } from './_play'

const BIO =
  'Product designer in Lisbon.\nI draw interfaces.\nOff screen: tiles and trams.\nAsk me about type.'

export default function TextareaAutosizeControlledExample() {
  const [value, setValue] = createSignal('')
  return (
    <div class="stack">
      <Field.Root name="bio" class="field">
        <Field.Label>Bio</Field.Label>
        <TextareaAutosize
          class="textarea-autosize"
          value={value()}
          minRows={2}
          maxRows={8}
          maxlength={280}
          {...play('TextareaAutosize', { onValueChange: (next: string) => setValue(next) })}
        />
        <Field.Description class="muted">{value().length} of 280 characters</Field.Description>
      </Field.Root>
      <div class="row">
        <button class="button" type="button" onClick={() => setValue(BIO)}>
          Fill
        </button>
        <button class="button" type="button" onClick={() => setValue('')}>
          Clear
        </button>
      </div>
    </div>
  )
}
