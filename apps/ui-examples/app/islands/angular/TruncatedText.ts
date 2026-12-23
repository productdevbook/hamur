import { Component } from '@angular/core'
import { Tooltip } from '@hamur/ui-angular/tooltip'
import { TruncatedText } from '@hamur/ui-angular/truncated-text'
import { play } from './_play'

const ITEMS: { label: string; truncate: 'end' | 'middle'; lines: number; text: string }[] = [
  {
    label: 'Cut at the end',
    truncate: 'end',
    lines: 1,
    text: 'Quarterly revenue report, northern region, final draft',
  },
  {
    label: 'Cut after two lines',
    truncate: 'end',
    lines: 2,
    text: 'The new checkout keeps the basket while you sign in, remembers the delivery address and shows the full price, taxes included, before the last step.',
  },
  {
    label: 'Cut in the middle',
    truncate: 'middle',
    lines: 1,
    text: 'storefront/packages/checkout/src/components/PaymentSummary.tsx',
  },
  { label: 'Fits, stays whole', truncate: 'end', lines: 1, text: 'Notes.md' },
]

@Component({
  selector: 'truncated-text-example',
  imports: [Tooltip, TruncatedText],
  template: `
    <div hamurTooltipProvider class="truncated-text-stack">
      <label class="truncated-text-wide">
        Box width
        <select class="truncated-text-toggle">
          <option value="box-narrow">Narrow</option>
          <option value="box-wide">Wide</option>
        </select>
      </label>
      @for (item of items; track item.label) {
        <div>
          <span class="truncated-text-caption">{{ item.label }}</span>
          <div class="truncated-text-box">
            <ng-container
              hamurTruncatedTextRoot
              [truncate]="item.truncate"
              [lines]="item.lines"
              [open]="play.value('Root', 'open', item === items[0])"
              (openChange)="play.emit('Root', 'openChange', $event, item === items[0])"
            >
              <span hamurTruncatedTextText class="truncated-text-line" [text]="item.text"></span>
              <ng-template hamurTruncatedTextPortal [container]="play.value('Portal', 'container', item === items[0])">
                <div hamurTruncatedTextPositioner [sideOffset]="8">
                  <div hamurTruncatedTextPopup class="truncated-text-popup" [attr.data-cmp-popup]="play.value('Popup', 'data-cmp-popup', item === items[0])">
                    <div hamurTruncatedTextArrow class="truncated-text-arrow"></div>
                    {{ item.text }}
                  </div>
                </div>
              </ng-template>
            </ng-container>
          </div>
        </div>
      }
    </div>
  `,
})
export default class Example {
  protected readonly items = ITEMS
  protected readonly play = play
}
