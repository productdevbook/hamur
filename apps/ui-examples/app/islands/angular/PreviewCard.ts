import { Component } from '@angular/core'
import { PreviewCard } from '@hamur/ui-angular/preview-card'

@Component({
  selector: 'preview-card-example',
  imports: [PreviewCard],
  template: `
    <ng-container hamurPreviewCardRoot>
      <p class="preview-text">
        The principles of good
        <a hamurPreviewCardTrigger class="preview-link" href="#typography">typography</a>
        hold up on screens too.
      </p>
      <ng-template hamurPreviewCardPortal>
        <div hamurPreviewCardPositioner [sideOffset]="8">
          <div hamurPreviewCardPopup class="popover preview-card">
            <div hamurPreviewCardArrow class="arrow"></div>
            <p class="popover-title">Typography</p>
            <p class="muted">
              The craft of arranging type so that written words are legible and pleasant to read.
            </p>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {}
