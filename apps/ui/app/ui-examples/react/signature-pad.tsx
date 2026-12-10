import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import {
  SignaturePad,
  SignaturePadClear,
  SignaturePadControl,
  SignaturePadGuide,
  SignaturePadRedo,
  SignaturePadStrokes,
  SignaturePadUndo,
} from '@/components/ui/signature-pad'

// shadcn has no Signature Pad; the Control is the Input's box and Undo, Redo and Clear are the Button's.
export default function SignaturePadDemo() {
  return (
    <Field className="w-96 max-w-full">
      <FieldLabel>Signature</FieldLabel>
      <SignaturePad>
        <SignaturePadControl>
          <SignaturePadGuide>×</SignaturePadGuide>
          <SignaturePadStrokes />
        </SignaturePadControl>
        <SignaturePadUndo />
        <SignaturePadRedo />
        <SignaturePadClear />
      </SignaturePad>
      <FieldDescription>Sign with your mouse, finger or a pen.</FieldDescription>
    </Field>
  )
}
