import { Component } from '@angular/core'
import { Popconfirm } from '@hamur/ui-angular/popconfirm'

@Component({
  selector: 'popconfirm-example',
  imports: [Popconfirm],
  template: `
    <ng-container hamurPopconfirmRoot>
      <button hamurPopconfirmTrigger class="button danger">Delete</button>
      <ng-template hamurPopconfirmPortal>
        <div hamurPopconfirmPositioner [sideOffset]="8">
          <div hamurPopconfirmPopup class="popover">
            <div hamurPopconfirmArrow class="arrow"></div>
            <h2 hamurPopconfirmTitle class="popover-title">Delete this item?</h2>
            <p hamurPopconfirmDescription class="muted">This cannot be undone.</p>
            <div class="actions">
              <button hamurPopconfirmCancel class="button">Cancel</button>
              <button hamurPopconfirmConfirm class="button danger">Delete</button>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
