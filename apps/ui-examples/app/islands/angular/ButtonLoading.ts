import { Component, InjectionToken, inject, signal } from '@angular/core'
import { Button } from '@hamur/ui-angular/button'

// Counted per application, so the server and the hydrating client give the same id.
const LABEL_IDS = new InjectionToken('ButtonLoadingLabelIds', {
  providedIn: 'root',
  factory: () => ({ count: 0 }),
})

@Component({
  selector: 'button-loading-example',
  imports: [Button],
  template: `
    <button
      hamurButton
      class="button"
      [disabled]="loading()"
      focusableWhenDisabled
      [attr.aria-labelledby]="labelId"
      (click)="submit()"
    >
      <span [id]="labelId">{{ loading() ? 'Submitting' : 'Submit' }}</span>
    </button>
  `,
})
export default class Example {
  loading = signal(false)
  labelId = `button-loading-label-${++inject(LABEL_IDS).count}`

  submit() {
    this.loading.set(true)
    setTimeout(() => this.loading.set(false), 4000)
  }
}
