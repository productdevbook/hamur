import { Component } from '@angular/core'
import { Toast, injectToastManager } from '@hamur/ui-angular/toast'

interface CustomToastData {
  userId: string
}

// The button and the list read the manager of the provider above them, so they are components
// applied to the button and to the viewport.
@Component({
  selector: 'button[customToast]',
  host: { type: 'button', '(click)': 'action()' },
  template: `Create custom toast`,
})
class CustomToast {
  toastManager = injectToastManager<CustomToastData>()

  action() {
    const data: CustomToastData = {
      userId: '123',
    }

    this.toastManager.add({
      title: 'Toast with custom data',
      data,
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
            <h2 hamurToastTitle class="toast-stack-title">{{ toast.title }}</h2>
            @if (toast.data?.userId !== undefined) {
              <p hamurToastDescription class="toast-stack-description">
                data.userId is {{ toast.data?.userId }}
              </p>
            } @else {
              <p hamurToastDescription class="toast-stack-description"></p>
            }
          </div>
          <button hamurToastClose class="toast-stack-button">Dismiss</button>
        </div>
      </div>
    }
  `,
})
class ToastList {
  toastManager = injectToastManager<CustomToastData>()
}

@Component({
  selector: 'toast-custom-example',
  imports: [Toast, CustomToast, ToastList],
  template: `
    <ng-container hamurToastProvider>
      <button customToast class="button"></button>
      <ng-template hamurToastPortal>
        <div hamurToastViewport toastList class="toast-stack-viewport"></div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
