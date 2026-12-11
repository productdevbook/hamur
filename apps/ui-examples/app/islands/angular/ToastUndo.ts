import { Component } from '@angular/core'
import { Toast, injectToastManager } from '@hamur/ui-angular/toast'

// The button and the list read the manager of the provider above them, so they are components
// applied to the button and to the viewport.
@Component({
  selector: 'button[undoForm]',
  host: { type: 'button', '(click)': 'action()' },
  template: `Perform action`,
})
class Form {
  toastManager = injectToastManager()

  action() {
    const id = this.toastManager.add({
      title: 'Action performed',
      description: 'You can undo this action.',
      type: 'success',
      timeout: 10000,
      actionProps: {
        children: 'Undo',
        onClick: () => {
          this.toastManager.close(id)
          this.toastManager.add({
            title: 'Action undone',
          })
        },
      },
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
          <div class="toast-stack-text with-action">
            <div class="toast-stack-message">
              <h2 hamurToastTitle class="toast-stack-title"></h2>
              <p hamurToastDescription class="toast-stack-description"></p>
            </div>
            <button hamurToastAction class="toast-stack-button"></button>
          </div>
        </div>
      </div>
    }
  `,
})
class ToastList {
  toastManager = injectToastManager()
}

@Component({
  selector: 'toast-undo-example',
  imports: [Toast, Form, ToastList],
  template: `
    <ng-container hamurToastProvider>
      <button undoForm class="button"></button>
      <ng-template hamurToastPortal>
        <div hamurToastViewport toastList class="toast-stack-viewport"></div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
