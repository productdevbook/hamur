import { Component } from '@angular/core'
import { Popover } from '@hamur/ui-angular/popover'
import { TruncatedText } from '@hamur/ui-angular/truncated-text'

const RECORDS = [
  'Annual report of the cooperative, with the auditor’s notes',
  'Delivery schedule for the week after the public holiday',
  'Minutes of the residents’ meeting about the new courtyard',
]

@Component({
  selector: 'truncated-text-popover-example',
  imports: [Popover, TruncatedText],
  template: `
    <ul class="truncated-text-records">
      @for (record of records; track record) {
        <li class="truncated-text-record">
          <div class="truncated-text-record-name">
            <ng-container hamurTruncatedTextRoot>
              <span hamurTruncatedTextText class="truncated-text-line" [text]="record"></span>
              <ng-template hamurTruncatedTextPortal>
                <div hamurTruncatedTextPositioner [sideOffset]="8">
                  <div hamurTruncatedTextPopup class="truncated-text-popup"></div>
                </div>
              </ng-template>
            </ng-container>
          </div>
          <ng-container hamurPopoverRoot>
            <button hamurPopoverTrigger class="button" [attr.aria-label]="'Details of ' + record">
              Details
            </button>
            <ng-template hamurPopoverPortal>
              <div hamurPopoverPositioner [sideOffset]="8">
                <div hamurPopoverPopup class="truncated-text-popup truncated-text-record-popup">
                  <h2 hamurPopoverTitle class="popover-title">Full name</h2>
                  <p hamurPopoverDescription class="muted">{{ record }}</p>
                </div>
              </div>
            </ng-template>
          </ng-container>
        </li>
      }
    </ul>
  `,
})
export default class Example {
  protected readonly records = RECORDS
}
