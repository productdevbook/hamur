import { Component } from '@angular/core'
import { Toast, injectToastManager } from '@hamur/ui-angular/toast'

const TEXTS = [
  'Short message.',
  'A bit longer message that spans two lines.',
  'This is a longer description that intentionally takes more vertical space to demonstrate stacking with varying heights.',
  'An even longer description that should span multiple lines so we can verify the clamped collapsed height and smooth expansion animation when hovering or focusing the viewport.',
]

// The button and the list read the manager of the provider above them, so they are components
// applied to the button and to the viewport.
@Component({
  selector: 'button[toastButton]',
  host: { type: 'button', '(click)': 'createToast()' },
  template: `Create varying height toast`,
})
class ToastButton {
  toastManager = injectToastManager()
  count = 0

  createToast() {
    this.count += 1
    const description = TEXTS[Math.floor(Math.random() * TEXTS.length)]
    this.toastManager.add({
      title: `Toast ${this.count} created`,
      description,
    })
  }
}

@Component({
  selector: '[toastList]',
  imports: [Toast],
  template: `
    @for (toast of toastManager.toasts(); track toast.id) {
      <div hamurToastRoot [toast]="toast" class="toast-stack">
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
}

@Component({
  selector: 'toast-varying-heights-example',
  imports: [Toast, ToastButton, ToastList],
  template: `
    <ng-container hamurToastProvider>
      <button toastButton class="button"></button>
      <ng-template hamurToastPortal>
        <div hamurToastViewport toastList class="toast-stack-viewport"></div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
