import { Component, signal } from '@angular/core'
import { Popconfirm } from '@hamur/ui-angular/popconfirm'

@Component({
  selector: 'popconfirm-async-example',
  imports: [Popconfirm],
  template: `
    <div class="stack">
      <ng-container hamurPopconfirmRoot [onConfirm]="remove">
        <button hamurPopconfirmTrigger class="button danger">Delete</button>
        <ng-template hamurPopconfirmPortal>
          <div hamurPopconfirmPositioner [sideOffset]="8">
            <div hamurPopconfirmPopup class="popover">
              <div hamurPopconfirmArrow class="arrow"></div>
              <h2 hamurPopconfirmTitle class="popover-title">Delete this item?</h2>
              <p hamurPopconfirmDescription class="muted">
                Deleting takes a moment. You can still cancel.
              </p>
              <div class="actions">
                <button hamurPopconfirmCancel class="button">Cancel</button>
                <button hamurPopconfirmConfirm class="button danger">Delete</button>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
      <p class="muted">{{ status() }}</p>
    </div>
  `,
})
export default class Example {
  readonly status = signal('Nothing deleted yet')

  readonly remove = () =>
    new Promise<void>((resolve) => {
      setTimeout(() => {
        this.status.set('Deleted')
        resolve()
      }, 1200)
    })
}
