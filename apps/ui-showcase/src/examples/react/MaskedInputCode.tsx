import { Field } from '@hamur/ui-react/field'
import { MaskedInput } from '@hamur/ui-react/masked-input'
import { play } from '../play'

const tokens = {
  A: { pattern: /[A-Z0-9]/, transform: (char: string) => char.toUpperCase() },
}

export default function MaskedInputCodeExample() {
  return (
    <Field.Root name="gift-card" className="field">
      <Field.Label>Gift card code</Field.Label>
      <MaskedInput.Root
        className="masked-input"
        mask="AAAA-AAAA-AAAA"
        tokens={tokens}
        overwrite
        {...play('Root')}
      >
        <MaskedInput.Input
          className="input masked-input-input"
          autoComplete="off"
          {...play('Input')}
        />
        <MaskedInput.Guide className="masked-input-guide" {...play('Guide')} />
      </MaskedInput.Root>
      <Field.Description className="muted">
        12 letters or digits, on the back of the card. Typing replaces the character after the
        cursor.
      </Field.Description>
    </Field.Root>
  )
}
