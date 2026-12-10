import { Component } from '@angular/core'
import { Toast, injectToastManager } from '@hamur/ui-angular/toast'

// The button and the list read the manager of the provider above them, so they are components
// applied to the button and to the viewport.
@Component({
  selector: 'button[toastButton]',
  host: { type: 'button', '(click)': 'createToast()' },
  template: `Create toast`,
})
class ToastButton {
  toastManager = injectToastManager()
  count = 0

  createToast() {
    this.count += 1
    this.toastManager.add({
      title: `Toast ${this.count} created`,
      description: 'This is a toast notification.',
    })
  }
}

@Component({
  selector: '[toastList]',
  imports: [Toast],
  template: `
    @for (toast of toastManager.toasts(); track toast.id) {
      <div hamurToastRoot [toast]="toast" swipeDirection="up" class="toast-stack top">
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
  selector: 'toast-position-example',
  imports: [Toast, ToastButton, ToastList],
  template: `
    <ng-container hamurToastProvider>
      <button toastButton class="button"></button>
      <ng-template hamurToastPortal>
        <div hamurToastViewport toastList class="toast-stack-viewport top"></div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
