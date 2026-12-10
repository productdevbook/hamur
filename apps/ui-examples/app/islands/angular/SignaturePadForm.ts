import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { SignaturePad, getSignatureBounds } from '@hamur/ui-angular/signature-pad'
import type { SignaturePadValue } from '@hamur/ui-angular/signature-pad'

function sent(form: HTMLFormElement) {
  return [...new FormData(form)]
    .map(([key, value]) => {
      const text = String(value)
      return `${key}=${text.length > 40 ? `${text.slice(0, 40)}… (${text.length} characters)` : text}`
    })
    .join('&')
}

@Component({
  selector: 'signature-pad-form-example',
  imports: [Form, Field, SignaturePad],
  template: `
    <form
      hamurForm
      class="stack"
      (formSubmit)="onFormSubmit($event.details.event)"
      (reset)="submitted.set('')"
    >
      <div hamurFieldRoot name="signature" class="field" [validate]="validate">
        <label hamurFieldLabel>Signature</label>
        <div hamurSignaturePadRoot class="signature-pad" required>
          <div hamurSignaturePadControl class="signature-pad-control">
            <div hamurSignaturePadGuide class="signature-pad-guide">×</div>
            <svg hamurSignaturePadStrokes></svg>
          </div>
          <button hamurSignaturePadUndo class="button signature-pad-button">Undo</button>
          <button hamurSignaturePadRedo class="button signature-pad-button">Redo</button>
          <button hamurSignaturePadClear class="button signature-pad-button">Clear</button>
        </div>
        <p hamurFieldDescription class="muted">The form sends the signature as a PNG data URL.</p>
        <div hamurFieldError class="error" match="valueMissing">Sign before you send.</div>
        <div hamurFieldError class="error" match="customError"></div>
      </div>
      <div class="row">
        <button class="button" type="reset">Reset</button>
        <button class="button" type="submit">Send</button>
      </div>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  submitted = signal('')

  validate = (value: unknown) => {
    const bounds = getSignatureBounds(value as SignaturePadValue)
    return bounds && bounds.width < 60 ? 'Draw a signature at least 60 px wide.' : null
  }

  onFormSubmit(event: Event) {
    this.submitted.set(sent(event.target as HTMLFormElement))
  }
}
