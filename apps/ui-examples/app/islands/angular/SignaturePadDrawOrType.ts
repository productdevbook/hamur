import { Component, signal } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { Form } from '@hamur/ui-angular/form'
import { SignaturePad } from '@hamur/ui-angular/signature-pad'
import { Tabs } from '@hamur/ui-angular/tabs'

function sent(form: HTMLFormElement) {
  return [...new FormData(form)]
    .map(([key, value]) => {
      const text = String(value)
      return `${key}=${text.length > 40 ? `${text.slice(0, 40)}… (${text.length} characters)` : text}`
    })
    .join('&')
}

@Component({
  selector: 'signature-pad-draw-or-type-example',
  imports: [Form, Field, SignaturePad, Tabs],
  template: `
    <form hamurForm class="stack" (formSubmit)="onFormSubmit($event.details.event)">
      <div hamurTabsRoot class="tabs" [value]="mode()" (valueChange)="setMode($event.value)">
        <div hamurTabsList class="tabs-list" aria-label="How to sign">
          <button hamurTabsTab class="tab" value="draw">Draw</button>
          <button hamurTabsTab class="tab" value="type">Type</button>
          <span hamurTabsIndicator class="tabs-indicator"></span>
        </div>
        <div hamurTabsPanel class="tabs-panel" value="draw" keepMounted>
          <div hamurFieldRoot name="signature" class="field">
            <label hamurFieldLabel>Signature</label>
            <div
              hamurSignaturePadRoot
              class="signature-pad"
              [required]="mode() === 'draw' && typed() === ''"
              (valueChange)="drawn.set($event.value.length > 0)"
            >
              <div hamurSignaturePadControl class="signature-pad-control">
                <div hamurSignaturePadGuide class="signature-pad-guide">×</div>
                <svg hamurSignaturePadStrokes></svg>
              </div>
              <button hamurSignaturePadUndo class="button signature-pad-button">Undo</button>
              <button hamurSignaturePadRedo class="button signature-pad-button">Redo</button>
              <button hamurSignaturePadClear class="button signature-pad-button">Clear</button>
            </div>
            <div hamurFieldError class="error" match="valueMissing">
              Sign here, or type your name instead.
            </div>
          </div>
        </div>
        <div hamurTabsPanel class="tabs-panel" value="type" keepMounted>
          <div hamurFieldRoot name="typedName" class="field">
            <label hamurFieldLabel>Full name</label>
            <input
              hamurFieldControl
              class="input"
              autocomplete="name"
              [required]="mode() === 'type' && !drawn()"
              [value]="typed()"
              (valueChange)="typed.set($event.value)"
            />
            <p hamurFieldDescription class="muted">
              Your typed name signs the form as a drawn signature would.
            </p>
            <div hamurFieldError class="error" match="valueMissing">
              Type your name, or draw your signature instead.
            </div>
          </div>
        </div>
      </div>
      <button class="button" type="submit">Sign</button>
      @if (submitted()) {
        <pre class="output">{{ submitted() }}</pre>
      }
    </form>
  `,
})
export default class Example {
  mode = signal('draw')
  typed = signal('')
  drawn = signal(false)
  submitted = signal('')

  setMode(value: unknown) {
    this.mode.set(String(value))
  }

  onFormSubmit(event: Event) {
    this.submitted.set(sent(event.target as HTMLFormElement))
  }
}
