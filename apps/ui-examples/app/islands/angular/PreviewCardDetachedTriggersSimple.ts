import { Component } from '@angular/core'
import { PreviewCard, createPreviewCardHandle } from '@hamur/ui-angular/preview-card'

const demoPreviewCard = createPreviewCardHandle()

@Component({
  selector: 'preview-card-detached-triggers-simple-example',
  imports: [PreviewCard],
  template: `
    <div>
      <p class="preview-text">
        The principles of good
        <a
          hamurPreviewCardTrigger
          class="preview-link"
          [handle]="demoPreviewCard"
          href="https://en.wikipedia.org/wiki/Typography"
          >typography</a
        >
        remain in the digital age.
      </p>

      <ng-container hamurPreviewCardRoot [handle]="demoPreviewCard">
        <ng-template hamurPreviewCardPortal>
          <div hamurPreviewCardPositioner [sideOffset]="8">
            <div hamurPreviewCardPopup class="pc-popup">
              <div hamurPreviewCardArrow class="arrow"></div>
              <div class="pc-content">
                <img
                  width="224"
                  height="150"
                  class="pc-image"
                  src="https://images.unsplash.com/photo-1619615391095-dfa29e1672ef?q=80&w=448&h=300"
                  alt="Station Hofplein signage in Rotterdam, Netherlands"
                />
                <p class="pc-summary">
                  <strong>Typography</strong> is the art and science of arranging type to make
                  written language clear, visually appealing, and effective in communication.
                </p>
              </div>
            </div>
          </div>
        </ng-template>
      </ng-container>
    </div>
  `,
})
export default class Example {
  readonly demoPreviewCard = demoPreviewCard
}
