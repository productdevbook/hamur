import { Component } from '@angular/core'
import { Toast, injectToastManager } from '@hamur/ui-angular/toast'

// The button and the list read the manager of the provider above them, so they are components
// applied to the button and to the viewport.
@Component({
  selector: 'button[toastButton]',
  host: { type: 'button', '(click)': 'add()' },
  template: `Save draft`,
})
class ToastButton {
  toastManager = injectToastManager()
  count = 0
  add() {
    this.count += 1
    this.toastManager.add({
      title: `Draft ${this.count} saved`,
      description: 'You can find it in your drafts.',
    })
  }
}

@Component({
  selector: '[toastList]',
  imports: [Toast],
  template: `
    @for (toast of toastManager.toasts(); track toast.id) {
      <div hamurToastRoot [toast]="toast" class="toast">
        <div hamurToastContent class="toast-content">
          <h2 hamurToastTitle class="toast-title"></h2>
          <p hamurToastDescription class="muted"></p>
          <button hamurToastClose class="toast-close" aria-label="Dismiss">Dismiss</button>
        </div>
      </div>
    }
  `,
})
class ToastList {
  toastManager = injectToastManager()
}

@Component({
  selector: 'toast-example',
  imports: [Toast, ToastButton, ToastList],
  template: `
    <ng-container hamurToastProvider>
      <button toastButton class="button"></button>
      <ng-template hamurToastPortal>
        <div hamurToastViewport toastList class="toast-viewport"></div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
