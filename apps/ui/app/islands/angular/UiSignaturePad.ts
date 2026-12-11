import { Component } from '@angular/core'
import { Field, FieldDescription, FieldLabel } from '@hamur/ui/angular/field/field'
import {
  SignaturePad,
  SignaturePadClear,
  SignaturePadControl,
  SignaturePadGuide,
  SignaturePadRedo,
  SignaturePadStrokes,
  SignaturePadUndo,
} from '@hamur/ui/angular/signature-pad/signature-pad'

// shadcn has no Signature Pad; the Control is the Input's box and Undo, Redo and Clear are the Button's.
@Component({
  selector: 'ui-signature-pad-demo',
  imports: [
    Field,
    FieldDescription,
    FieldLabel,
    SignaturePad,
    SignaturePadClear,
    SignaturePadControl,
    SignaturePadGuide,
    SignaturePadRedo,
    SignaturePadStrokes,
    SignaturePadUndo,
  ],
  template: `
    <div uiField class="w-96 max-w-full">
      <label uiFieldLabel>Signature</label>
      <div uiSignaturePad>
        <div uiSignaturePadControl>
          <div uiSignaturePadGuide>×</div>
          <svg uiSignaturePadStrokes></svg>
        </div>
        <button uiSignaturePadUndo></button>
        <button uiSignaturePadRedo></button>
        <button uiSignaturePadClear></button>
      </div>
      <p uiFieldDescription>Sign with your mouse, finger or a pen.</p>
    </div>
  `,
})
export default class Example {}
