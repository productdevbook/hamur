import { Field } from '@hamur/ui-solid/field'
import { MaskedInput } from '@hamur/ui-solid/masked-input'
import { play } from './_play'

const tokens = {
  A: { pattern: /[A-Z0-9]/, transform: (char: string) => char.toUpperCase() },
}

export default function MaskedInputCodeExample() {
  return (
    <Field.Root name="gift-card" class="field">
      <Field.Label>Gift card code</Field.Label>
      <MaskedInput.Root
        class="masked-input"
        mask="AAAA-AAAA-AAAA"
        tokens={tokens}
        overwrite
        {...play('Root')}
      >
        <MaskedInput.Input class="input masked-input-input" autocomplete="off" {...play('Input')} />
        <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
      </MaskedInput.Root>
      <Field.Description class="muted">
        12 letters or digits, on the back of the card. Typing replaces the character after the
        cursor.
      </Field.Description>
    </Field.Root>
  )
}
