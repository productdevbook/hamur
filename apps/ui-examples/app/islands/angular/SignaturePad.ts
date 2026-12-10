import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { SignaturePad } from '@hamur/ui-angular/signature-pad'

@Component({
  selector: 'signature-pad-example',
  imports: [Field, SignaturePad],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel>Signature</label>
      <div hamurSignaturePadRoot class="signature-pad">
        <div hamurSignaturePadControl class="signature-pad-control">
          <div hamurSignaturePadGuide class="signature-pad-guide">×</div>
          <svg hamurSignaturePadStrokes></svg>
        </div>
        <button hamurSignaturePadUndo class="button signature-pad-button">Undo</button>
        <button hamurSignaturePadRedo class="button signature-pad-button">Redo</button>
        <button hamurSignaturePadClear class="button signature-pad-button">Clear</button>
      </div>
      <p hamurFieldDescription class="muted">
        Sign with your mouse, finger or a pen. Ctrl+Z undoes, Ctrl+Y redoes and Delete clears.
      </p>
    </div>
  `,
})
export default class Example {}
