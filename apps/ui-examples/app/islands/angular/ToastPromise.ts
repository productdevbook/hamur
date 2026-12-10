import { Component } from '@angular/core'
import { Toast, injectToastManager } from '@hamur/ui-angular/toast'

// The button and the list read the manager of the provider above them, so they are components
// applied to the button and to the viewport.
@Component({
  selector: 'button[promiseDemo]',
  host: { type: 'button', '(click)': 'runPromise()' },
  template: `Run promise`,
})
class PromiseDemo {
  toastManager = injectToastManager()

  runPromise() {
    this.toastManager
      .promise(
        // Simulate an API request with a promise that resolves after 2 seconds
        new Promise<string>((resolve, reject) => {
          const shouldSucceed = Math.random() > 0.3 // 70% success rate
          setTimeout(() => {
            if (shouldSucceed) {
              resolve('operation completed')
            } else {
              reject(new Error('operation failed'))
            }
          }, 2000)
        }),
        {
          loading: 'Loading data…',
          success: (data: string) => `Success: ${data}`,
          error: (err: Error) => `Error: ${err.message}`,
        },
      )
      // The returned promise rejects with the error, which the toast already shows.
      .catch(() => {})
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
  selector: 'toast-promise-example',
  imports: [Toast, PromiseDemo, ToastList],
  template: `
    <ng-container hamurToastProvider>
      <button promiseDemo class="button"></button>
      <ng-template hamurToastPortal>
        <div hamurToastViewport toastList class="toast-stack-viewport"></div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
