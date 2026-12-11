import { Component, signal } from '@angular/core'
import { Button } from '@hamur/ui-angular/button'
import { Toast, createToastManager, injectToastManager } from '@hamur/ui-angular/toast'

const anchoredToastManager = createToastManager()

// The toasts read the manager of the provider above them, so they are a component applied to the
// viewport.
@Component({
  selector: '[anchoredToasts]',
  imports: [Toast],
  template: `
    @for (toast of toastManager.toasts(); track toast.id) {
      <div hamurToastPositioner [toast]="toast" class="toast-anchored-positioner">
        <div hamurToastRoot [toast]="toast" class="toast-anchored">
          <div hamurToastContent>
            <p hamurToastDescription></p>
          </div>
        </div>
      </div>
    }
  `,
})
class AnchoredToasts {
  toastManager = injectToastManager()
}

@Component({
  selector: 'toast-anchored-example',
  imports: [Toast, Button, AnchoredToasts],
  template: `
    <ng-container hamurToastProvider [toastManager]="anchoredToastManager">
      <ng-template hamurToastPortal>
        <div hamurToastViewport anchoredToasts class="toast-anchored-viewport"></div>
      </ng-template>
      <button
        #copyButton
        hamurButton
        class="icon-square"
        aria-label="Copy to clipboard"
        [disabled]="copied()"
        focusableWhenDisabled
        (click)="handleCopy(copyButton)"
      >
        @if (copied()) {
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            style="display: block"
          >
            <path d="m2.5 8.5 4 4 7-9" />
          </svg>
        } @else {
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            style="display: block"
          >
            <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          </svg>
        }
      </button>
    </ng-container>
  `,
})
export default class Example {
  anchoredToastManager = anchoredToastManager
  copied = signal(false)

  handleCopy(button: HTMLButtonElement) {
    this.copied.set(true)

    anchoredToastManager.add({
      description: 'Copied',
      positionerProps: {
        anchor: button,
        sideOffset: 10,
      },
      timeout: 1500,
      onClose: () => {
        this.copied.set(false)
      },
    })
  }
}
