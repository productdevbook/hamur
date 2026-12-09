<script lang="ts">
  import { Field } from '../../../src/field'
  import { SignaturePad } from '../../../src/signature-pad'

  const line = {
    pointerType: 'mouse' as const,
    points: [
      { x: 20, y: 30, pressure: 0.5 },
      { x: 60, y: 40, pressure: 0.5 },
      { x: 100, y: 60, pressure: 0.5 },
    ],
  }
</script>

<form>
  <Field.Root>
    <Field.Label>Signature</Field.Label>
    <SignaturePad.Root name="signature" format="json" defaultValue={[line]}>
      <SignaturePad.Control style="width: 300px; height: 150px">
        <SignaturePad.Guide>×</SignaturePad.Guide>
        <SignaturePad.Strokes />
      </SignaturePad.Control>
      <SignaturePad.Clear>Clear</SignaturePad.Clear>
      <SignaturePad.Undo>Undo</SignaturePad.Undo>
      <SignaturePad.Redo>Redo</SignaturePad.Redo>
    </SignaturePad.Root>
  </Field.Root>
</form>
<SignaturePad.Root required>
  <SignaturePad.Control aria-label="Your signature">
    <SignaturePad.Strokes />
  </SignaturePad.Control>
</SignaturePad.Root>
<p>after</p>
