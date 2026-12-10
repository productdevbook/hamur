import { Component } from '@angular/core'
import { Toast, injectToastManager } from '@hamur/ui-angular/toast'

// The button and the list read the manager of the provider above them, so they are components
// applied to the button and to the viewport.
@Component({
  selector: 'button[pulseToastButton]',
  host: { type: 'button', '(click)': 'createToast()' },
  template: `Save draft`,
})
class PulseToastButton {
  toastManager = injectToastManager()

  createToast() {
    this.toastManager.add({
      id: 'save-status',
      title: 'Draft saved',
      description: 'Click again while it is visible to replay the pulse.',
    })
  }
}

@Component({
  selector: '[toastList]',
  imports: [Toast],
  template: `
    @for (toast of toastManager.toasts(); track toast.id) {
      <div hamurToastRoot [toast]="toast" [class]="classOf(toast.updateKey)">
        <div hamurToastContent class="toast-stack-content">
          <div class="toast-stack-text">
            <h2 hamurToastTitle class="toast-stack-title"></h2>
            <p hamurToastDescription class="toast-stack-description"></p>
          </div>
          <button hamurToastClose class="toast-stack-button">Dismiss</button>
        </div>
      </div>
    }
  `,
})
class ToastList {
  toastManager = injectToastManager()

  // New toasts start with `updateKey: 0`, so the first add skips the replay pulse.
  classOf(updateKey: number | undefined) {
    return updateKey
      ? `toast-stack ${updateKey % 2 === 0 ? 'pulse-even' : 'pulse-odd'}`
      : 'toast-stack'
  }
}

@Component({
  selector: 'toast-deduplicate-example',
  imports: [Toast, PulseToastButton, ToastList],
  template: `
    <ng-container hamurToastProvider>
      <button pulseToastButton class="button"></button>
      <ng-template hamurToastPortal>
        <div hamurToastViewport toastList class="toast-stack-viewport"></div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
