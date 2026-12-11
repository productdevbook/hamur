import { Field } from '@hamur/ui-react/field'
import { SignaturePad } from '@hamur/ui-react/signature-pad'
import { play } from './_play'

export default function SignaturePadExample() {
  return (
    <Field.Root className="field">
      <Field.Label>Signature</Field.Label>
      <SignaturePad.Root className="signature-pad" {...play('Root')}>
        <SignaturePad.Control className="signature-pad-control" {...play('Control')}>
          <SignaturePad.Guide className="signature-pad-guide" {...play('Guide')}>
            ×
          </SignaturePad.Guide>
          <SignaturePad.Strokes {...play('Strokes')} />
        </SignaturePad.Control>
        <SignaturePad.Undo className="button signature-pad-button" {...play('Undo')}>
          Undo
        </SignaturePad.Undo>
        <SignaturePad.Redo className="button signature-pad-button" {...play('Redo')}>
          Redo
        </SignaturePad.Redo>
        <SignaturePad.Clear className="button signature-pad-button" {...play('Clear')}>
          Clear
        </SignaturePad.Clear>
      </SignaturePad.Root>
      <Field.Description className="muted">
        Sign with your mouse, finger or a pen. Ctrl+Z undoes, Ctrl+Y redoes and Delete clears.
      </Field.Description>
    </Field.Root>
  )
}
