import { Field } from '@hamur/ui-solid/field'
import { SignaturePad } from '@hamur/ui-solid/signature-pad'
import { play } from '../play'

export default function SignaturePadExample() {
  return (
    <Field.Root class="field">
      <Field.Label>Signature</Field.Label>
      <SignaturePad.Root class="signature-pad" {...play('Root')}>
        <SignaturePad.Control class="signature-pad-control" {...play('Control')}>
          <SignaturePad.Guide class="signature-pad-guide" {...play('Guide')}>
            ×
          </SignaturePad.Guide>
          <SignaturePad.Strokes {...play('Strokes')} />
        </SignaturePad.Control>
        <SignaturePad.Undo class="button signature-pad-button" {...play('Undo')}>
          Undo
        </SignaturePad.Undo>
        <SignaturePad.Redo class="button signature-pad-button" {...play('Redo')}>
          Redo
        </SignaturePad.Redo>
        <SignaturePad.Clear class="button signature-pad-button" {...play('Clear')}>
          Clear
        </SignaturePad.Clear>
      </SignaturePad.Root>
      <Field.Description class="muted">
        Sign with your mouse, finger or a pen. Ctrl+Z undoes, Ctrl+Y redoes and Delete clears.
      </Field.Description>
    </Field.Root>
  )
}
